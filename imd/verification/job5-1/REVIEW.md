# Job 5.1 focused code review — commit `00eedc7` (tree `35bcdf9`)

Scope, as asked by the owner's agent: `src/persistence/manifest-parts.ts`, `src/intake/publication.ts`,
`src/persistence/validation.ts`, `src/persistence/discovery.ts`, plus `export.ts`, `operations.ts` and
`src/contracts/canonical/intake.ts` where they call into it. Reviewer wrote none of this commit.

## Can an incomplete, reordered, altered or partly published manifest pass as complete?

| Attack | Where it is stopped | Test |
|---|---|---|
| Part missing on read | `readParts` throws `incomplete` on a null revision; `verifyParts` also requires `parts.length === partRevisionIds.length` | `intake-large`: each part removed in turn, receipt verification and discovery both reject |
| Parts reordered | `verifyParts` requires `row.revisionId === partRevisionIds[i]` and entry keys `file-1…file-N` continuous across parts; `partsDigest` is over the ordered part hashes | reversed pins rejected at validation and publication |
| Part duplicated / source swapped in | validator: distinct ids, first equals the primary pin; `verifyParts`: distinct `manifestId`, `recordType` and `basis` checked | both rejected |
| Part content altered, its row hash recomputed | `partsDigest` no longer matches the ordered hashes | altered relationship with recomputed sha256 rejected on receipt and discovery |
| Forged `partsDigest` | `canonicalDigest(hashes) !== partsDigest` | rejected |
| Partly published | every part, Finding batch, disposition and claim settlement run inside one `store.transact`; any failure rolls the prefix back | failure injected at each part boundary leaves 0 revisions and 0 operations |
| Disposition written outside intake | `reservedIntakeType`: ordinary writes of `intake-disposition` and `finding` are always denied (v1 and v2) | existing Job 5 tests |

Read paths that return a v2 disposition verify its parts first: discovery (`discover`, used by the
`inspect` CLI), receipt verification (`operations.ts`) and archive read/restore (`export.ts`).

**Verdict: no way found to have an incomplete, reordered, altered or partly published manifest accepted
as complete.** No blocking finding.

## Observations (not blocking)

1. **Low.** `StoreReader.revision()` itself returns a v2 disposition without checking its parts. It is an
   internal interface; every public read path goes through `readParts`. Future code that reads
   dispositions directly must call `readParts` too.
2. **Informational.** An exported archive that is rewritten as a whole (part, `partsDigest`, disposition
   row hash and ledger digests all recomputed) is self-consistent and cannot be detected. This is the
   general limit of an unsigned archive (Job 3), not a Job 5.1 defect; signed records are planned with
   the hybrid signature decision.
3. **Informational.** All writes of a large intake share one transaction and hold the writer lock for
   its duration (10,000 files: 16 parts plus Finding batches). Concurrent writers wait. Worth measuring
   before large multi-writer deployments.

## Incomplete PyTorch coverage

A file the scanner could not fully cover produces its own public Finding ("Scanner reported incomplete
coverage of this file.") with an incomplete-inspection limitation, and the manifest scope keeps
`coverage` partial or unknown. The package can still be `accepted-for-review`. Tessera has no
security-approval status and no admission yet, so nothing can treat it as a full pass today. **Job 6
must refuse a package with any incomplete-coverage Finding unless an explicit policy allows it.**

## Tree on the new main

The patch was applied to tree `14685a2` (the PR #5 head) and produced `35bcdf9`. A squash merge of PR #5
yields the same tree, so the same patch must give `35bcdf9` again; this is re-checked after the merge.

## Follow-up on head `38f8858` (owner's agent questions)

**1. Tampering inside an exported archive.** `archive-tamper.mjs` (run: `node archive-tamper.mjs <checkout>` after
`npm run build`) publishes 2,000 files (3 manifest parts), exports, then forges the archive with every row hash and
the archive file's hash, line count and byte count recomputed, so only the content checks remain:

| Forgery | `readArchive` | import | revisions after import |
|---|---|---|---|
| part content altered | rejected | invalid | 0 |
| part removed | rejected | invalid | 0 |
| component moved between parts | rejected | invalid | 0 |
| parts reordered in the disposition (disposition rehashed) | rejected | invalid | 0 |
| part altered and `partsDigest` recomputed (disposition rehashed, ledger untouched) | rejected | invalid | 0 |

Control: the untampered archive imports (5 revisions). The last row shows the ledger check catching what the part
check alone cannot. Only a rewrite of the ledger too would pass, the unsigned-archive limit above.

**2. Unverified `revision()`.** In `src`, the only direct callers outside the stores are `readParts` itself and
Job 3 write validation (`validation.ts`), which loads pinned rows to check references, not to trust a manifest as
complete. No Tessera read path returns a v2 disposition without `readParts`. The raw reader is still reachable by
host code through `store.read(reader => …)`. Requirement for later jobs: any code that consumes a disposition
calls `readParts` (or a public read path) first, and the guide says the raw reader returns unverified rows.

**3. Incomplete coverage (Job 6 requirement).** Incomplete inspection never counts as a full security pass. A
package with any incomplete-coverage Finding is refused for admission unless an explicit policy allows it, and an
admission made under such a policy keeps the incomplete status visible on the admitted record.
