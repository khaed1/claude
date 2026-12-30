# Tessera: handoff

Start here. This page explains the whole project: what it is, what exists, where every piece lives, the
rules to follow, and what comes next. Last updated 2026-12-23.

> **There are two Tessera codebases. Read section 0 first.** Active development now happens in
> **`github.com/khaed1/Tessera`** (the rebuild). Sections 1 to 10 describe the earlier **ModelHub-based
> prototype** in this repository (`khaed1/claude`, branch `claude/kind-shannon-ipnors`), which still runs on testnet.

---

## 0. Two codebases: the rebuild and the prototype

| | **Rebuild (active)** | **Prototype (earlier)** |
|---|---|---|
| Repository | https://github.com/khaed1/Tessera, branch `main` | https://github.com/khaed1/claude, branch `claude/kind-shannon-ipnors` (not `main`) |
| Origin | Started 2026-12-21 from an architecture and strategy document set, then built by imd.fun goal jobs | ModelHub goals 1 to 4 from imd.fun, extended here (sections 3 to 5) |
| What it is | A spec-driven rebuild: 12 domains, 6 canonical contracts, 5 first-release workflows, 8 hard gates | Working testnet system: Sepolia registry, `tessera-hub` CLI, IPFS web app, Filecoin storage |
| Stack | TypeScript, Node.js 24.21.0, npm 11.19.0, JSON Schema 2020-12 (ajv), offline vendored deps | Solidity (Foundry), Python 3.11 CLI, Vite + React web app |
| Licence | Apache-2.0 | Apache-2.0 |
| CI | Azure Pipelines (`azure-pipelines.yml`), org `khaled20140311`, project `tess` (private), linked to GitHub | None hosted (local test runs) |

**How they relate.** The rebuild does not import any prototype code. Its assessment (below) treats the Sepolia
contracts as unverified and says not to use chain records as the identity or trust root until they are
reviewed (architecture baseline B:1170-1185). Whether the prototype's contracts, CLI or web app feed into the
rebuild is an open owner decision. Until then, keep new work in `khaed1/Tessera`. Change the prototype only
when the owner asks; its Phase 2 plan (section 9) is on hold.

### 0.1 Rebuild: where things are (`khaed1/Tessera` @ `main` = `f330093`)

| Path | What |
|---|---|
| `docs/architecture/` | Seven design documents: architecture baseline (B), canonical data contracts (C), domain map (D), logical data model (L), requirements and traceability (R), system context and trust boundaries (Z), threat model (T) |
| `docs/strategy/` | Core archive and preservation strategy (S), product direction and preservation economics (P) |
| `src/contracts/`, `schemas/` | `ArtifactReference` and `VerificationResult` types and their closed v1 JSON Schemas |
| `src/verify/`, `src/cli/verify.ts` | Offline streaming SHA-256 verifier and the `verify` CLI (human and JSON output; only `match` exits 0) |
| `test/`, `fixtures/` | 270 tests in 7 files (acceptance, contracts, CLI, verifier, toolchain, docs, streaming) |
| `docs/verifier/` | Verifier guide, acceptance evidence, compatibility notes, `check-report.md` (verified 270/270) |
| `vendor/npm/`, `package-lock.json` | Every dependency as a local tarball with lockfile integrity; installs offline |
| `scripts/check.mjs` | The single check: offline install, typecheck, build, tests under a network guard |

Check, with Node 24.21.0 and npm 11.19.0 exactly:

```bash
TESSERA_STRICT_RUNTIME=1 npm run check
```

**Key ideas from the design:** Core Model Collection (files Tessera actually preserves) and Historical Registry
(records only, never downloadable) must never be merged. The index is a derived view, never an authority.
"Declared", "observed", "integrity-checked" and "recently retrievable" are four separate preservation states.
A digest match proves byte equality only, not authenticity, rights or safety. Hub and CLI give the same outcomes,
and local verification works without any Tessera server.

### 0.2 Rebuild: imd.fun jobs

| Job | imd job id | Result | State |
|---|---|---|---|
| Assessment and handoff | `d3e503f6-83b3-4a1e-adbc-7147c0f7b89d` | [report](https://github.com/Identity-md/research/blob/main/jobs/d3e503f6-83b3-4a1e-adbc-7147c0f7b89d/files/artifacts/goal/writeup/report.md): repo was docs only; gaps, conflicts, 8-step plan, first task with AC-1 to AC-13 | Done |
| Job 1: toolchain and offline verifier | `b86b500b-1b39-44d0-977f-11d7a53c119d` | [report](https://github.com/Identity-md/research/blob/main/jobs/b86b500b-1b39-44d0-977f-11d7a53c119d/files/artifacts/goal/writeup/report.md) with an embedded Git bundle; corrected commit R1 `29df603`. Imported, reviewed, CI green, squash-merged as [PR #1](https://github.com/khaed1/Tessera/pull/1) into `main` (`2e87b43`) | Done |
| Job 2: canonical records and shared contracts | `abbc8de8-652a-41bc-a2f8-02996eee7dcc` | [report](https://github.com/Identity-md/research/blob/main/jobs/abbc8de8-652a-41bc-a2f8-02996eee7dcc/files/artifacts/goal/writeup/report.md); bundle in `identity-md-launches/goal-3853-tessera-job-2` @ `e76b85d`. Model, ModelVersion, Artifact and Source records, 5 schemas, `validateRecordSet`, 422 tests (verified locally). Pushed as branch `feature/job2-canonical-records` (`ad597a2`, parent `2e87b43`); Azure CI green. Not merged: a correction job (R2) is planned for missing records, lineage, Source detail, correction semantics, unknown fingerprints and derivation-cycle scope | Merged in PR #2 (`f330093`) |

| Job 2 R2: canonical contracts corrections | `13eba7f7-6c3a-4d3f-97ba-066522fc88b9` | Brief: `imd/briefs/job2-r2.md` in this repo. [Report](https://github.com/Identity-md/research/blob/main/jobs/13eba7f7-6c3a-4d3f-97ba-066522fc88b9/files/artifacts/goal/writeup/report.md); bundle in `identity-md-launches/goal-3858-tessera-job-2` @ `791711a`. Adds Release Assertion, Lineage, Manifest, Completeness, Occurrence, Transformation and Change records, richer Source, explicit unknown fingerprint, per-source derivation-cycle check, status vocabulary and Finding envelope; 686 tests (verified locally). Pushed as branch `feature/job2-r2-corrections` (`e78a901`, parent `ad597a2`); Azure CI green. Known gaps: replacement kind/subject not checked, transformation occurrence pins not compared, no cross-assertion lineage cycles, Finding/Status outside `validateRecordSet`, no separate post-integration audit | Merged in PR #2 (`f330093`) |
| Job 2 R3: cross-record validation hardening | `88572ca8-8997-4ced-a47f-2183a62a6e3c` | Brief: `imd/briefs/job2-r3.md`. On top of `e78a901`: change replacement kind/subject (supersession may cross subjects), transformation occurrence pins, lineage cycles, misplaced fixture, independent review. The imd request filter refused earlier wordings that named internal items, the worker's workspace, a pre-check and runtime versions. [Report](https://github.com/Identity-md/research/blob/main/jobs/88572ca8-8997-4ced-a47f-2183a62a6e3c/files/artifacts/goal/writeup/report.md); bundle in `identity-md-launches/goal-3861-tessera-job-2` @ `13ad7bd`. 756 tests (verified locally); independent review found no wrong verdicts. Pushed as branch `feature/job2-r3-hardening` (`6c15f1d`, parent `e78a901`); Azure: two runs green, a third was still queued when last checked. Open: a 95-record lineage case took 14.4 s (fixed by R4), some impossible heads lack their own error (low) | Merged in PR #2 (`f330093`) |
| Job 2 R4: bounded lineage validation | `4e916b49-c353-4221-acdd-59132c2f869c` | Brief: `imd/briefs/job2-r4.md`. On top of `6c15f1d`: a deterministic work-step budget for lineage (and derivation) validation, a distinct `validation-budget-exceeded` issue, never accept on exhaustion, verdict parity with R3. [Report](https://github.com/Identity-md/research/blob/main/jobs/4e916b49-c353-4221-acdd-59132c2f869c/files/artifacts/goal/writeup/report.md); bundle in `identity-md-launches/goal-3863-tessera-job-2` @ `da5f7b2`. Default 10,000,000 steps; 765 tests (verified locally). Pushed as `feature/job2-r4-bounded-lineage` (`727cfa9`); Azure green. Open: F1 uncounted grouping work, F2 no test of the explanation bound, F3 `workLimit: undefined` undocumented; verdicts near the limit depend on record order | Merged in PR #2 (`f330093`) |
| Job 2 R5: close budget review findings | `a743268d-f0f7-4a4b-be2d-2eecca2875d9` | Brief: `imd/briefs/job2-r5.md`. On top of `727cfa9`: F1–F3, mixed-set test, order-independent validation. [Report](https://github.com/Identity-md/research/blob/main/jobs/a743268d-f0f7-4a4b-be2d-2eecca2875d9/files/artifacts/goal/writeup/report.md); bundle in `identity-md-launches/goal-3872-tessera-job-2` @ `f0d995a`. `e8292f4` (parent `727cfa9`); 797 tests (verified locally); default limit unchanged; verdict, codes and steps now independent of record order. Open (low): sorting not counted in steps (callers need an input-size limit), O1 test could be stronger, duplicated-`revisionId` predecessor-cycle naming | Merged in PR #2 (`f330093`) |
| Job 3: persistence, authorization, operation history | `149378a9-573a-4381-99d7-605baa5c96e0` | Brief: `imd/briefs/job3.md`. [Report](https://github.com/Identity-md/research/blob/main/jobs/149378a9-573a-4381-99d7-605baa5c96e0/files/artifacts/goal/writeup/report.md). No bundle/patch files were attached (the job ran out of episodes); the tree was rebuilt locally from `identity-md-launches/goal-3876-tessera-job-3` @ `4878620` (`overlay/` + PGlite 0.2.13 tarball checked against its SHA-512) and matches: commit `a9f7b61`, tree `f72df76`, parent `f330093`. Pushed as `feature/job3-persistence` @ `34bfc5c` (same tree and parent; message without the attribution trailer). 952 tests (verified locally). Storage port with memory and PostgreSQL adapters (PGlite for offline tests), durable operations, capability authorization, append-only history, RFC 8785, JCS JSON Lines export/import, limits. The planned independent review did not run; the report's own review lists 4 major findings (M1 never run against a PostgreSQL server; M2 pending/timeout not durable; M3 history records successes only; M4 Job 2 validation bound not wired, write path skips cross-record validation). R2 brief: `imd/briefs/job3-r2.md` (M4, M1, document M2/M3, review, bundle files) | Branch pushed, no PR |
| Job 3 R2: validated writes, real PostgreSQL, review, package | `41efb3fa-3abe-4f03-a428-135dd3d0d8b5` | Brief: `imd/briefs/job3-r2.md` (sent unchanged). [Report](https://github.com/Identity-md/research/blob/main/jobs/41efb3fa-3abe-4f03-a428-135dd3d0d8b5/files/artifacts/goal/writeup/report.md); files in `identity-md-launches/goal-3879-tessera-job-3` @ `67ece2c`. Two candidates, both children of `34bfc5c`. **R2** `b3e7a69` (tree `1ff659e`): bundle delivered and verified, 1045 tests, reviewed by four reviewers, live suite 37/37 on PG 17/18, but High H1 open (a backend that ends during a transaction crashes the process). **R3** `cd1c091` (tree `9ca1be6`): rebuilt locally from the report's appendix diff and matches; fixes H1, limits-before-stale-head, missing rejection-kind tests. Verified here: strict check 1066/1066; `npm run test:postgres` 42/42 on PostgreSQL 16.15; H1 probe (`pg_terminate_backend`, idle and active) crashes R2 and is handled by R3. Also 42/42 on PostgreSQL 17.12 and 18.7 (embedded-postgres binaries), H1 probe handled on all three. Pushed: `feature/job3-persistence` fast-forwarded `34bfc5c` → `cd1c091` (R3); R2 kept as `feature/job3-r2-reviewed` @ `b3e7a69`. R3 package built and verified from a clean checkout: `imd/deliveries/job3-r3/` (bundle `10ca8800…`, patch `27f5ab0d…`, SHA256SUMS `ec72fb69…`). Azure PostgreSQL job (PG 17.7) runs only when queued manually with `runPostgres`. Not independently reviewed; review brief `imd/briefs/job3-r3-review.md`. Open: Medium-1 (4096-revision subject limit), Low-4 (lineage writes scan the whole store under the writer lock), Azure PostgreSQL job never run | R3 on branch |
| Job 3 R3 review: independent review of `cd1c091` | `c72f7571-b4cf-42e6-8558-46df40b0c203` | Brief: `imd/briefs/job3-r3-review.md` (sent without its last line). [Report](https://github.com/Identity-md/research/blob/main/jobs/c72f7571-b4cf-42e6-8558-46df40b0c203/files/artifacts/goal/writeup/report.md). 33 review items, 21 on native PostgreSQL 16.15/17.12/18.7. **No Critical, no High.** Areas 2–4 pass (no lost update or partial operation in 12,500 randomised writes under backend kills; all ten Job 2 rejection kinds leave no rows). Two Medium, both inherited from R2: F1 a silent connection (no FIN/RST) keeps its lease and the writer lock with no deadline, blocking all writers and `close()`; F2 `Store.transact` replaces a callback's own throw after 40P01 and commits on retry (built-in write path unaffected). Eight Low (F3–F10: SQLSTATE lost before COMMIT, mixed missing-reference count, docs for `workLimit`/retry/`status()`, test gaps, multi-command query). Tested fix diffs for F2, F3, F4 in the report's appendix A, not applied; F1 has a suggested fix only. Medium-1, Low-4, M3 as documented; M2 worse than documented (F1) | Delivered; fixes not applied |
| Job 3 R4: review fixes, done directly (no imd job) | — | Requested by the owner's agent before merge. `feature/job3-persistence` fast-forwarded `cd1c091` → `bcdefcf` (tree `de081d3`). F1 fixed: each pool sends `idle_in_transaction_session_timeout` (default 30 s, so the server ends a silent session and frees `tessera_lock`), each transaction has a lease deadline (default 60 s) that destroys the socket (no COMMIT after it, connection discarded), plus pool `connectionTimeoutMs`; options on `createPgSqlClient(url, options)`. A COMMIT already sent is resolved by the receipt read-back. Remaining limit documented: a statement the server is still running is bounded only by `statement_timeout`/`lock_timeout`. F2/F3/F4 from review diffs A.1–A.3; F7 keeps the write's SQLSTATE (`readBackSqlstate`); F5/F6/F9/F10 docs; F8 error-code assertions and a note on the live retry test. Verified: strict check 1096/1096; `npm run test:postgres` 48/48 on PostgreSQL 16.15, 17.12 and 18.7, including `test/postgres/silent.test.mjs` (TCP relay that freezes both directions without FIN/RST: lock freed, lease ended, nothing commits late; silent after COMMIT read back once); the same silent tests fail on R3; H1 probe unchanged on all three. [PR #3](https://github.com/khaed1/Tessera/pull/3) opened as a draft; Azure 5/5 green on `bcdefcf`. **R4.1** `1a75659` (tree `e75c05e`), after the owner's agent reviewed R4: a statement still running when the network goes silent kept the lock (live test fails on `bcdefcf`), and a connection string could disable the idle bound. Now every transaction sets `statement_timeout` (new `statementTimeoutMs`, default 45 s) and `idle_in_transaction_session_timeout` with `SET LOCAL` in the BEGIN round trip, both required below `leaseTimeoutMs`; a pg connection without the private socket the deadline destroys is refused before BEGIN (pg pinned 8.23.1; pg uses the same socket on its own timeout); offline test on the real driver against a silent wire-protocol peer. Verified: check 1099/1099; live 49/49 on PG 16.15/17.12/18.7 with 3 silent tests (after lock, running statement, after COMMIT) and a hostile connection string; H1 clean. Azure 6/6 green on `1a75659` (incl. manual build 63). Owner approved; [PR #3](https://github.com/khaed1/Tessera/pull/3) squash-merged into `main` as `6edf375` (tree `e75c05e`, identical to `1a75659`; parent `f330093`). Job 3 closed. Next: Job 4 | Merged |
| Job 4: discovery + CLI inspect | `76b79c2b-9865-4375-85f9-2fcf47cd0806` | Brief: `imd/briefs/job4.md`, sent without its last sentence (no push/PR/merge; imd cannot write to the repo anyway). Base `main` @ `6edf375`. Public reads (option B, owner decision): no grant or login. Includes assessment step 4 criteria: empty result means "not in this store", index freshness shown. [Report](https://github.com/Identity-md/research/blob/main/jobs/76b79c2b-9865-4375-85f9-2fcf47cd0806/files/artifacts/goal/writeup/report.md); files in `identity-md-launches/goal-3897-tessera-job-4` @ `36ddf7f`, `delivery/job4-final/` (bundle `c3c7cf5d…`, patch `003d0e8e…`, SHA256SUMS `81ba1466…`). Commit `4e5fe67` (tree `447d2c2`, parent `6edf375`), 29 files, no new dependency, new `inspect` bin. Verified here: checksums, bundle, commit/tree/parent, fsck, patch gives the same tree; strict check 1230/1230; `npm run test:postgres` 63/63 on PostgreSQL 16.15, 17.12 and 18.7. Their strict check failed only on `test/pg-client-socket.test.mjs` (also on base): reproduced here as a test bug, a long TMPDIR makes the Unix socket path exceed 107 bytes and Node aborts; fix committed locally (branch `fix-socket-test`, not pushed). Review: no Critical/High; 3 Medium (M-1 incoming-reference lookup scanned rows in proportion to store size on live PG 17.5; M-2 malformed `PGPORT` breaks exit codes; M-3 archive mode replays the whole export each call), 9 Low; none fixed | Delivered; not pushed |
| Job 4 R2: targeted corrections | `879fffa1-351a-4510-bd1d-2db04211b981` | Brief: `imd/briefs/job4-r2.md` (sent without the push/PR sentence). [Report](https://github.com/Identity-md/research/blob/main/jobs/879fffa1-351a-4510-bd1d-2db04211b981/files/artifacts/goal/writeup/report.md); files in `identity-md-launches/goal-3900-tessera-job-4` @ `b86baa7`, `delivery/job4-r2/` (bundle `e8d322f0…`, patch `e93973ab…`, SHA256SUMS `ac8868f2…`). Commit `bc5dc87` (tree `d5ecc8d`, parent `4e5fe67`), 12 files. M-1 fixed (target index rebuilt by migration 3; 26 rows examined per page at 5k/10k vs 2,527/5,027 before, EXPLAIN evidence on PG 16.9/17.5/18.1); M-2 `PG*` cleared; M-3 limit enforced while reading; L-7 display-only escaping; socket test path fix. Their strict check exited 1 only because their machines refuse Unix sockets (`listen EPERM`). Verified here: checksums, bundle, commit/tree/parent, fsck, patch tree; strict check **exit 0, 1245/1245**; socket test passes with a long TMPDIR; `npm run test:postgres` 66/66 on PostgreSQL 16.15, 17.12 and 18.7. Review: no Critical/High; open Medium: a URL with duplicate `host` parameters passes validation and connects to localhost (should be exit 4); open Low: U+2061–U+2064 not escaped in text output. Both fixed here in `d89b7c8` (tree `2efde62`, parent `bc5dc87`): repeated or empty `host`/`hostaddr` is exit 4; text output escapes all Unicode Cf characters (display only); new tests fail on `bc5dc87`. Strict check exit 0, 1246/1246; live 66/66 on PG 16.15/17.12/18.7. Pushed `feature/job4-discovery` (`4e5fe67` → `bc5dc87` → `d89b7c8`); [PR #4](https://github.com/khaed1/Tessera/pull/4) opened as a draft. Owner's agent review: a Cf character beyond U+FFFF was escaped from its first UTF-16 unit only (distinct tags looked identical); fixed in `94af1c9` (tree `87f89ed`), test fails on `d89b7c8`; check 1247/1247, live 66/66 on PG 16/17/18. Azure 6/6 green on `94af1c9`. Owner approved; [PR #4](https://github.com/khaed1/Tessera/pull/4) squash-merged into `main` as `86e7ba1` (tree `87f89ed`, identical to `94af1c9`; parent `6edf375`). Job 4 closed. Next: Job 5 | Merged |
| Job 5: intake + validation | `7cbfa7c9-fa06-4d23-b6b7-397606c24e7a` | Brief: `imd/briefs/job5.md` (submitted text identical). Base `main` @ `86e7ba1` (tree `87f89ed`). Owner decisions: process isolation behind a technology-neutral interface (containers/microVMs later); sealed queue for embargoed Findings (no read API, release capability). [Report](https://github.com/Identity-md/research/blob/main/jobs/7cbfa7c9-fa06-4d23-b6b7-397606c24e7a/files/artifacts/goal/writeup/report.md); files in `identity-md-launches/goal-3920-tessera-job-5` @ `e7135c3`, `delivery/` (bundle `4ae9677c…`, patch `8200f360…`). Commit `41a02ec` (tree `1c739cf`, parent `86e7ba1`), 70 files (+19,422/−37), no dependency or upstream test changes. Verified here: checksums, bundle, commit/tree/parent, fsck, patch tree; strict check **exit 0, 1945/1945**; `npm run test:postgres` 139/139 on PostgreSQL 16.15, 17.12, 18.7; `test/intake-input.test.mjs` 25/25 runs (their W1 timing flake not reproduced here). Throughput on 4 GiB of random data (4×1 GiB, real child): ~850 MiB/s vs `sha256sum` ~1460 MiB/s on the same disk; parent RSS ~88 MiB. Own hostile fixtures: `os.system` pickle flagged `pickle-import posix.system`, not executed; `../` tar and 512 MiB zip bomb → `rejected-at-intake`. Open from their review: R1 Medium (nesting depth > 16 leaves no disposition), R2 Medium (setup holds a concurrency slot past cancel/deadline), R3 Low (heap < 64 MiB accepted then every job refused), R4 trailing blank lines, W1 Medium (same-tick addition in a listed directory missed; flaky test). Known limits: resume rescans everything; manifest must fit one 256 KiB record (< ~4,096 files); pickles inside zip-based PyTorch files not scanned. Fixes here in `753372d` (tree `b26acf3`, parent `41a02ec`): R1 projection uses the bound path policy; R2 setup bounded by cancellation and wall budget; R3 heap below 64 MiB refused at construction; R4 whitespace; W1 directories re-listed after the walk. Five regression tests fail on `41a02ec`. Measured manifest capacity: about 630 files with ordinary names (not ~4,000 as the report estimated); documented in `docs/intake.md` with the zip-pickle gap. Strict check exit 0, 1951/1951; live 139/139 on PG 16.15/17.12/18.7. Pushed `feature/job5-intake`; [PR #5](https://github.com/khaed1/Tessera/pull/5) opened as a draft. Owner's agent review: R1–R4 sound; W1 guarantee to be stated exactly; a guide sentence contradicted R1. Fixed in `54919be` (tree `14685a2`): raw-byte re-listing, guide states re-listing is not an atomic snapshot and later stages must consume only manifest files and verify SHA-256; stale sentence removed. Check 1951/1951, live 139/139 on PG 16/17/18. Azure pending. Azure 6/6 green on `54919be`. Owner approved; [PR #5](https://github.com/khaed1/Tessera/pull/5) squash-merged into `main` as `fbee7e0` (tree `14685a2`, identical to `54919be`; parent `86e7ba1`). Job 5 closed. | Merged |
| Job 5.1: multi-record manifest + PyTorch zip pickle scan | `116f82fb-5972-4b97-8a09-623342437baf` | Brief: `imd/briefs/job5-1.md` (submitted text identical). Base `feature/job5-intake` @ `54919be` (tree `14685a2`). [Report](https://github.com/Identity-md/research/blob/main/jobs/116f82fb-5972-4b97-8a09-623342437baf/files/artifacts/goal/writeup/report.md); the final files are Base85 inside the report (tar.xz `ed3238f1…`; bundle `42a35b3e…`, patch `d72fc6be…`); the goal repo's `delivery/` holds a superseded `bc48178`. Commit `00eedc7` (tree `35bcdf9`, parent `54919be`), 36 files (+1,268/−151); 7 existing intake tests changed because overflow now batches instead of rejecting (each changed assertion replaced by a stronger one). Multipart dispositions use v2 with ordered `partRevisionIds` and `partsDigest`; single-part stays v1; `maxEntries` ceiling 100,000; PyTorch zip members scanned. Their review: 2 High and 3 Medium fixed after the review; **no non-author reviewed the final diff**. Verified here: checksums, bundle, commit/tree/parent, fsck, patch tree; strict check **exit 0, 1969/1969**; live 148/148 on PG 16.15/17.12/18.7. Own tests (real child): malicious `archive/data.pkl` in a `.pt` → `pickle-import`, not executed; a second pickle `archive/net/hidden` in a `.bin` → flagged; 2,000 files (old limit ~630) → v2, 4 parts, 2,000 components and 2,000 distinct hashes across parts, `partsDigest` present. Azure 6/6 green on PR #5 (`753372d` and `54919be`). Logs on `00eedc7` and a focused code review (no blocking finding) in `imd/verification/job5-1/`. Re-applied on the squashed main as `38f8858` (tree `35bcdf9`, identical; parent `fbee7e0`); pushed `feature/job5-1-manifests`; [PR #6](https://github.com/khaed1/Tessera/pull/6) opened as a draft. Owner's agent review: no blocking issue; follow-up (archive tampering probe, `revision()` callers) in `imd/verification/job5-1/REVIEW.md`. Azure 6/6 green on `38f8858` (and 6/6 on main `fbee7e0`). Owner approved; [PR #6](https://github.com/khaed1/Tessera/pull/6) squash-merged into `main` as `041155b` (tree `35bcdf9`, identical to `38f8858`; parent `fbee7e0`). Job 5.1 closed. Next: Job 6 (Admission), bound by the intake trust rules. | Merged |
| Job 6: archive admission | `71131bff-87d6-4777-b036-b36ccfd61b09` | Brief: `imd/briefs/job6.md` (2,997 chars), approved by the owner after review rounds with the owner's agent; submitted text identical (created 2026-12-27 19:30 UTC). Base `main` @ `041155b` (tree `35bcdf9`). Scope: per-collection curators and versioned Admission Policy; capabilities `admission.submit`, `admission.decide`, `access.determine`; Tessera Core held only by Tessera's designated authority; eight outcomes, each an Admission Decision, archive records only for core/registry/both/partial; D-08 Access Determination for public download (grants no other right); Core gates (allowed determination, incomplete coverage, missing entries); Registry needs no intake. Out: storage, replication, retrieval, voting, tokens, scoring. Completed 2026-12-27 22:09 UTC **unfinished** (`ready=false`): [report](https://github.com/Identity-md/research/blob/main/jobs/71131bff-87d6-4777-b036-b36ccfd61b09/files/artifacts/goal/writeup/report.md); no product commit, bundle, patch or independent review. Partial source in `identity-md-launches/goal-3943-tessera-job-6` @ `3a046f3` (overlay `src/`, `schemas/`, `test/` on `041155b` → tree `8a55a16`, 24 files +5,758/−46; reproduced here). Present: nine admission record types and validators, per-collection authorization for the three capabilities, verified intake reader, D-08 determinations, Core gates, internal append helper, private-evidence helpers. Missing: the authorized atomic decision operation (no service ties them together). Their open High issues: no atomic authorized decision operation; gate trusts the supplied determination, not the current one; public exception can mask a sealed coverage gap; archive, discovery and inspect do not handle admission types. Strict check here on `8a55a16`: exit 0, **2052/2052**. | Partial |
| Job 6.1: finish archive admission | `0392493e-b561-4fef-888d-8723b22b377f` | Brief: `imd/briefs/job6-1.md` (2,867 chars), approved by the owner; submitted text identical (created 2026-12-27 22:35 UTC). Continuation, not a redesign: base `main` @ `041155b`, overlay `src/`, `schemas/`, `test/` from `goal-3943-tessera-job-6` @ `3a046f3` → tree `8a55a16`. Scope: authorized atomic admission operation (recheck grant/collection/policy/candidate/prior decision, verified intake, current D-08, receipt, events, rollback); retries and concurrency; latest determination wins; per-gap justification for public and sealed coverage gaps (missing sealed evidence reads unknown); archive, discovery, search and inspect integration; privacy after successful export/restore/search/inspect. Done means a release: one commit on `041155b`, bundle, patch, SHA256SUMS, both rebuild the tree, offline + PG 16/17/18 on that commit, independent review of it. Completed 2026-12-28 06:51 UTC, **goal not met, no release**: [report](https://github.com/Identity-md/research/blob/main/jobs/0392493e-b561-4fef-888d-8723b22b377f/files/artifacts/goal/writeup/report.md). Frozen candidate `543666c` (tree `0cf85c3`, parent `041155b`), 76 files (+13,115/−108), no existing test changed; files in `identity-md-launches/goal-3964-tessera-job-6-1` @ `e5866f2` (bundle `3ee8697d…`, patch `bc236737…`). Two non-author reviews of that commit both say hold; 9 open defects: D1 recused curator decides by omitting the review; D2 sealed text of another intake accepted in public rationale; D3 timestamp-shaped sealed text passes; D4 sealed gap justification publishable in the same decision; D5 ordinary `inspect` exits 5 on any archive with an admission row; D6 restored store replays a retry that dropped its private input; D7 later denial/restriction on an overlapping scope ignored; D8 (medium) curation and views only by deep import, append helper callable without a grant; D9 (medium) public read types exclude admission rows. Verified here: checksums, bundle verify, commit/tree/parent, fsck, patch → `0cf85c3`; strict check exit 0, **2303/2303**; PG 16 250/250, 17 249/250 (one Job 3 connection-timeout under load), 18 250/250. Repair round here (owner approved fixing D1–D9 directly): four fix branches with failing-first tests, squashed into `9756a89` (tree `5de49de`, parent `041155b`, 90 files +14,920/−133); bundle and patch both rebuild the tree; strict check one run **2386/2386**; PG 16.15/17.12/18.7 **290/290** each. Independent review (non-author agent, read Contract 3 §28–45 in full): **HOLD** — D2–D9 fixed (literal-check limits remain), D1 partly; new F1 High (recused curator can still record reviews/recusals; mutual recusal opens the decision), F2 High (sealed gap never shown incomplete on the public Core record, even after release), seven Medium (F3–F9) and Low/Info. Evidence in `imd/verification/job6-1/`. Round 2 (owner ruled F2, F5, F6, F8): squashed `d5031c2` (tree `428124c`, parent `041155b`, 98 files); bundle/patch rebuild the tree; strict **2459/2459**; PG 16.15/17.12/18.7 **326/326** each. Second independent review (different agent): **HOLD** — F1–F5, F8, F10 fixed, F6 fixed in code, F7 partly; new N1 High (recused curator can admit the same package via a re-worded unresolved-subject candidate pinning the same intake), N2–N5 Low, N6 Low residual oracle (policy), N7 Info. Evidence in `imd/verification/job6-1/round2/`. Round 3 (owner ruled N1, N6, N4): squashed `f9760cf` (tree `036c955`, parent `041155b`, 102 files); bundle/patch rebuild the tree; strict **2487/2487**; PG 16.15/17.12/18.7 **340/340** each. Third independent review (different agent): **HOLD** — N1/F7 partly: R3-1 High (package identity includes paths; renamed/moved/subset re-uploads escape recusal), R3-2 Medium (transitive permanent grouping over-binds), R3-3/R3-4 Info. Evidence in `imd/verification/job6-1/round3/`. Round 4 (owner ruled R3-1–R3-4): squashed `1bf63b5` (tree `f18cdfc`, parent `041155b`, 104 files); bundle/patch rebuild the tree; strict **2531/2531**; PG 16.15/17.12/18.7 **362/362** each. Release published for review in `imd/verification/job6-1/round4/release/`. Final independent review assigned to IMD (owner decision; brief `imd/briefs/job6-2-review.md`, approved). IMD final review Job 6.2 (`1abd305e`, brief text identical; release identity confirmed by IMD): **HOLD** — CC-1 High (a schema-valid leap-second `effectiveFrom` such as `…23:59:60Z` parses as NaN and breaks admission reads across collections; mechanism confirmed here), CC-2 Medium (declared model/version mismatch defeats recusal), CC-4 Medium (Core decision without an identifiable assessment), RL-3 Medium (disclosure/designation re-sources a recusal beyond one hop); RL-1, RL-2 judged acceptable bounded limits; Lows RR-1, RR-2, RO-1, HO-1, HO-2, HO-4, CC-3, CC-6, CC-7, CC-9, CC-10, CC-11, AV-1, EF-4, RC-1, RC-2; report in `imd/verification/job6-2/imd-report.md`. Round 5 approved by owner: fix CC-1, CC-2, CC-4, RL-3 and every fixable Low (incl. HO-4 and CAL-1 if possible without architectural change); **CC-8 deferred** pending an owner ruling; RL-1/RL-2 stay as accepted bounded limits; re-review on IMD. Not pushed to Tessera; no PR. Round 5 done here: squashed `1ab6b93` (tree `fe8ecf4`, parent `041155b`, 114 files); bundle/patch rebuild the tree; strict **2679/2679**; PG 16.15/17.12/18.7 **435/435** each. Evidence and release in `imd/verification/job6-1/round5/`; re-review brief `imd/briefs/job6-3-review.md` (approved by the owner with one clarification on bad policy dates). IMD re-review Job 6.3 `a9a400fd-3c39-404b-a95b-ef59fb338899` (brief text identical; created 2026-12-30 00:16 UTC): **HOLD** — CC-1, CC-2, CC-4 and every other Job 6.2 finding fixed except RL-3 (partly); two Medium: POL-1 (a later unsupported legacy policy row stops an earlier valid schedule from taking effect; legacy round-4 stores only, fresh writes refuse; also blocks export of such stores) and RL-3-R (a peer disclosure on a bridge candidate lets the latest replacement of one recusal source satisfy another, so B admits T with no designation); Lows COLL-1 (held collision drops the other actor's withdrawal), RMA, RP-1–RP-6 (live vs replay parity), CF-1; 3a/3b/3d judged acceptable limits. Report in `imd/verification/job6-3/imd-report.md`, probes in `imd-probes/`. Round 6 approved by owner: fix RL-3-R, POL-1, COLL-1; RP-1–RP-6 and RMA assessed as not covered by an accepted limit (F13/N7 is about who wrote an archive, not rule parity; §29(5) requires a documented assessment for every admission) and fixed in scope; CF-1 tests and the export-failure doc note added; no redesign; success only on an IMD RELEASE. CC-8 still deferred. Not pushed to Tessera; no PR. Round 6 done here: squashed `f5574c7` (tree `861a9e3`, parent `041155b`, 121 files); bundle/patch rebuild the tree; strict **2822/2822**; PG 16.15/17.12/18.7 **506/506** each. Evidence and release in `imd/verification/job6-1/round6/`; re-review brief `imd/briefs/job6-4-review.md` (approved by the owner). IMD re-review Job 6.4 `a47570f6-fac2-46ec-a463-80281f9d7a13` (brief text identical; created 2026-12-30 20:24 UTC). | Round 6 fixed; IMD re-review running |

**PR #2** (https://github.com/khaed1/Tessera/pull/2), Job 2 and R2–R5, was squash-merged on 2026-12-24 as `main` = `f330093` (tree identical to R5 `e8292f4`; Azure green on all four builds).
Explorer: `https://explorer.imd.fun/jobs/<id>`. JSON: `https://api.imd.fun/jobs/<id>`.

**How imd results arrive.** imd goal trunks start from an "Empty workspace" commit, so they are not based on
`main`. Job 1's fix came as a Git bundle inside the report. The import that worked:

1. Clone `khaed1/Tessera`, then fetch the goal trunk commit from `identity-md-launches/goal-<n>-…`.
2. Extract the report's Base64 bundle, check its size and SHA-256 against the report, and run `git bundle verify`.
3. Fetch the bundle refs, check commit, parent and tree SHAs, `git fsck --strict`, and run the check with the pinned toolchain.
4. Push the feature branch, open a PR into `main`, and let Azure run on it. Merge only with the owner's approval.

Expect Job 2 to arrive the same way.

### 0.2.1 Header for every new imd job brief

Put this block at the very top of each new job's objective, and add a row each time a job is merged. It tells
workers that merged code is the source of truth, ahead of the design documents, and names the exact commit.

```markdown
## Context: previous jobs (read first)
Repo: https://github.com/khaed1/Tessera — base every change on `main` at commit `<current main SHA>`.
Merged code and its docs are the source of truth. The design documents under `docs/architecture/` and
`docs/strategy/` are background: where they disagree with merged code, follow the code and report the conflict.
Do not redesign or duplicate what earlier jobs built; extend it.

| Job | What it added | Where | Merged as |
|---|---|---|---|
| Job 1 | Toolchain (Node 24.21.0, npm 11.19.0, offline vendored deps), `ArtifactReference` and `VerificationResult` v1 schemas, offline streaming SHA-256 verifier, `verify` CLI, 270 tests, Azure CI | `src/contracts`, `src/verify`, `src/cli`, `schemas/`, `docs/verifier/` | PR #1, `2e87b43` |
| Job 2 (+R2–R5) | Eleven canonical record kinds, Status, Finding, `validateRecordSet` with a deterministic 10,000,000-step budget and order-independent verdicts; 797 tests | `src/contracts/canonical/`, `schemas/*-record.v1`, `docs/contracts/records.md` | PR #2, `f330093` |

Check before you start: `TESSERA_STRICT_RUNTIME=1 npm run check` passes on that commit.
```

Keep it current: after each merge, update the SHA and add the row (and update section 0.2 above).

### 0.3 Rebuild: what comes next (assessment section 9)

1. Done: toolchain, Contract 1 subset, offline verifier (Job 1).
2. Shared records and vocabulary (Job 2 covers most of it). Also in this step, and not named in the Job 2 brief:
   the Contract 2 finding envelope, one status vocabulary (intake disposition, archive class, the four custody
   states) and the request/response envelope with operation references. Check whether Job 2 delivers them.
3. Write foundations: authorization at the owning domain, durable operations, append-only history, persistence.
4. Workflow 1 read side: derived index, CLI `search` and `inspect`, then Hub views.
5. Workflow 3: bounded, isolated intake. 6. Workflow 4: curator-only admission. 7. Workflow 5: preservation, monitoring, recovery. 8. Workflow 2 complete.

**Decided by the owner (2026-12-23): no blockchain in the first release.**
- Steps 1 to 8 are built without any blockchain or smart contract. This answers assessment question 4 for the
  first release: the Sepolia contracts do not matter to it.
- Smart contracts come **after step 8**, as a separate job added to the plan. By then the records, identifiers
  and history exist, so the job can decide what actually needs to be on chain. Likely only hashes of records or
  versions, not full data. The prototype stores strings on chain at about 1.06M to 1.6M gas per commit.
- That job compares two options: **keep the prototype's ModelRegistry** (ownerless, tested on Sepolia, section 3)
  or **design a new contract** shaped to the rebuild's records. Choose from the working system, not in advance.
- Until then, keep the door open: when reviewing each job, check that identifiers stay stable and that records
  and versions can be reduced to a deterministic hash (the design already uses SHA-256 and append-only history).
  Don't add chain-specific fields or assumptions to the contracts.

**Direction agreed with the owner (2026-12-23): the Hub must survive losing any one server.** This is a
working direction to apply when writing the briefs for steps 3 and 4, not a final design.
- **Frontend:** a static build on IPFS and Arweave, opened through an ENS name (for example via eth.limo or
  Brave) and several IPFS gateways. Optional extras: an installable copy (PWA or desktop) and a Tor mirror.
- **Backend (index and API):** an official server for speed, but optional and replaceable. Its code stays open
  and easy for anyone to run (for example with Docker), so independent operators can run copies. One copy can run
  on a decentralized cloud such as Akash. The frontend keeps a user-editable list of backends and moves to the
  next one when one fails.
- **Servers can hide, not lie:** every file is checked against its SHA-256 on the user's device (the Job 1
  verifier), so a bad server can only withhold data, and the user can switch to another.
- **Fallback with no server:** signed snapshots of the index are published on IPFS regularly, and the frontend
  can read them directly (slower, possibly a little stale, but can't be shut down).
- **CLI:** works with no Hub at all (hard gate 5).
- **Requirements for steps 3 and 4:** the index must be exportable as a signed snapshot, and the backend must be
  easy for a third party to deploy. The assessment's suggested stack (PostgreSQL, Fastify) is fine as long as both
  hold. Options looked at and their limits: Fleek suits the frontend only; Internet Computer needs a redesign
  (no PostgreSQL); Nostr or Ceramic suit community data, not the main index; The Graph helps only once smart
  contracts exist.
- **Centralized services (Cloudflare, Vercel, Netlify, GitHub Pages, AWS and similar) are allowed only as extra
  copies, never as the only place for anything.** Good uses: a fast mirror of the frontend (for example
  Cloudflare Pages) next to IPFS, Arweave and ENS, and DDoS protection in front of the official server, as long as
  other backends are not behind it. Not allowed: the sole host of the frontend or backend. Keep ENS as the primary
  name and register any ordinary domain with a different company than the one hosting the site. Reasons: such a
  company can close accounts (Cloudflare dropped Daily Stormer in 2017 and Kiwi Farms in 2022), follows court and
  blocking orders, and forwards copyright complaints, which an archive of models can attract. Cloudflare's own IPFS
  gateway was retired (as far as known, in 2024), so it is no IPFS option.
- This matches the design's hard gates 1 (no mandatory Hub, index or gateway) and 5 (local verification without
  the official Hub), and its rule that the index is a derived view, never an authority.

**Lessons from Tornado Cash, agreed with the owner (2026-12-23).** From general knowledge; check details before
relying on them. After US sanctions in August 2022, its domain, GitHub repositories and several providers went away,
but the immutable contracts kept working and the IPFS frontend stayed reachable through `tornadocash.eth` and
mirrors. Its developers were still prosecuted, and in January 2024 a malicious governance proposal put
data-leaking code into the IPFS frontend. What to apply:
- **Frontend reachability:** IPFS, Arweave, ENS and many mirrors, as recorded above. This part worked for them.
- **Code outside GitHub:** keep mirrors of the repositories elsewhere (for example Codeberg, Radicle, IPFS), so one
  host closing them loses nothing.
- **Frontend integrity, not just availability:** sign every frontend release, publish each release's CID, and let
  users check what they load. No single person, and no easily captured vote, can change the published frontend.
- **Decentralization protects code, not people:** think about the identity and location of developers and
  operators, and get legal advice before any mainnet launch.
- **Tessera's likely risk is copyright (DMCA) on models and datasets,** lower than sanctions but real. The design's
  Core/Registry split and its rights rules (C:1405-1410) help limit it.

**Quantum-resistant identity and signatures, decided by the owner (2026-12-25).** A large quantum computer would
break today's signatures (ed25519, ECDSA as in Ethereum/Bitcoin wallets, RSA): it can recover a private key from its
public key and forge new signatures, also on old history. Hashes (SHA-256) and AES-256 stay safe in practice. So:
- **Hybrid from the first job that adds signatures:** every key and signature is ed25519 + ML-DSA-65 (NIST FIPS 204),
  and both must verify. A flaw in either one alone does not break Tessera.
- **Crypto agility:** every key, signature and digest names its algorithm; nothing is fixed in code. Signature
  envelopes (DSSE) hold several signatures, so an algorithm can be added beside an old one and the old one dropped
  later. Signed key-rotation records (the old key names its successor). Nodes can re-sign stored history with a new
  algorithm if an old one weakens.
- **Hashes:** stay SHA-256, always with the algorithm named. Note: several Job 2 schemas fix fingerprint
  `algorithm` to `const: "sha-256"`, so a new hash algorithm needs a new schema version.
- **Wallet keys are optional, never the core identity:** blockchain wallet signatures (ECDSA) are not
  quantum-resistant and are outside Tessera's control.
- **Node-to-node transport:** TLS with the hybrid X25519MLKEM768 key exchange (OpenSSL 3.5).
- Checked 2026-12-25: the pinned Node 24.21.0 (OpenSSL 3.5.8) supports ML-DSA-44/65/87, SLH-DSA and ML-KEM-768
  in `node:crypto` with no new dependency. ML-DSA-65: public key about 1.9 KB, signature about 3.3 KB (ed25519:
  32 and 64 bytes).

**Intake trust rules, decided by the owner (2026-12-27), binding on Job 6 and later.** Confirmed by the Job 5.1
review (`imd/verification/job5-1/REVIEW.md`):
1. **Raw `store.read` access does not validate multi-part intake state.** `StoreReader.revision()` returns a v2
   intake disposition without checking its manifest parts. Every consumer must verify it first (`readParts`, or a
   public read path: discovery, `inspect`, receipt verification, archive read/restore) before trusting it, and the
   guide must say that the raw reader returns unverified rows.
2. **Incomplete inspection is never a full security pass.** By default a package with any incomplete-coverage
   Finding is refused for admission. An exceptional admission policy must be explicit, and the admitted record must
   keep the incomplete status visible.

**Private model execution, future direction set by the owner (2026-12-27).** Applies only when model execution
enters scope (it is deferred from the first release, and the archive must never depend on it):
- **Confidential computing (TEE) with remote attestation that the client verifies** before sending data, and data
  encrypted end to end into the enclave (GPU confidential computing such as NVIDIA H100/H200/Blackwell, with AMD
  SEV-SNP or Intel TDX). The host operator (Akash or any other) must not be able to read inputs or outputs.
- Proof of which model ran (ZK or signed attestation) can come later; ZK alone does not hide inputs from the host.
- **Local execution** (download and run on one's own machine) stays the strongest private option.
- **Honest labels:** "private from the operator, trusting the chip vendor" for TEE (side channels exist); a
  no-logging policy (the Venice model) is labelled as a policy, not as private. FHE/MPC are not practical for large
  models today.

**Freenet as an extra publishing channel, deferred by the owner (2026-12-26).** Freenet (freenet.org, the Rust
rewrite) is a global key-value store whose keys are WebAssembly contracts with validation and merge rules, a close
match for Tessera's append-only records. It does not fit model files: ordinary peers give 5 GB by default, upload is
capped at 1 MB/s, and least-useful contracts are evicted. It also states it is not an anonymity system, and it is
still under active development with auto-updates. Possible later use: a read-only mirror of Tessera records and the
discovery index, plus a Hub UI served from the network; files stay on the Job 7 storage network. **Revisit only after
Jobs 7 and 8 are done.**

**Interoperability with NostrFace, proposal recorded by the owner (2026-12-30); not decided, not scheduled.**
NostrFace (nostrface.co, github.com/nostrface, MIT) is a live, Nostr-native discovery and P2P distribution layer for
open-weight models, datasets and static Spaces. It has signed NIP-35 `kind:2003` manifests on any relay set, hybrid
BitTorrent v1+v2 with HTTPS web seeds and IPFS as fallback, per-file SHA-256 checks, no accounts or KYC, a Tor mirror,
and Rust/Go/TypeScript CLIs. It self-reports 4,676 archives and 472 TB (not verified here). It has no admission
governance and no paid preservation: survival depends on volunteer seeders and Hugging Face web seeds. Tessera's
difference: curated Core/Registry admission (Contract 3), intake Findings and provenance, access determinations, and
guaranteed copies (Job 7). Proposal, both directions:
- **Out:** also publish Tessera manifests of admitted models as NIP-35 events, so the NostrFace network can carry and
  seed them next to Tessera's own paid copies.
- **In:** read their public catalog as a source of admission candidates, through normal intake and admission. No
  trust is taken from their signatures alone.

Questions for the owner when revisited:
- Event format mapping and which relays to use.
- Whether admission status should travel in the event.
- Legal exposure of seeding through public trackers.

**Revisit after Jobs 7 and 8**, with the Freenet item.

**Open owner decisions (assessment section 11):**
- Write down the stack decision as a decision record (B:754-765); it is used but not recorded.
- Minimum number of independent copies before "preserved" is shown.
- May rights-restricted items enter Core, or only the Registry?
- ~~Do the Sepolia contracts matter to the first release?~~ Decided: no (see above).
- Intake package format, resource limits and isolation mechanism.
- Admission criteria version and reviewer rules.

The assessment also lists nine conflicts between the design documents (section 7.2), for example which
operation names to use (it recommends the contracts document's names) and who owns preservation status.

---

# The ModelHub prototype (`khaed1/claude`)

Everything below describes the earlier prototype. Snapshot: commit `db3dfa4` on `claude/kind-shannon-ipnors`.

## 1. What Tessera is

**Tessera** ("Open models, held by everyone.") is a censorship-resistant, non-KYC, decentralized hub for AI
models (and later datasets): think Hugging Face, but nobody can delete a model or lock people out.

- Every model **version** is a commit recorded in an **ownerless, immutable registry contract** (Ethereum
  Sepolia testnet today).
- The commit points to a **manifest** on IPFS (`modelhub.manifest/1`) that lists every file with its SHA-256,
  and where to get it: HTTPS mirrors, **Filecoin** storage providers, **IPFS**, **BitTorrent**, Arweave.
- Clients (the `tessera` CLI and the static web app) download from whichever source works and **check every
  file against the manifest**, so no server has to be trusted.
- **Decentralization is the top priority.** Prefer designs where no single company, key or server can block,
  edit or delete anything. The hosted frontend may hide entries; the registry and storage can't be censored.

The project started as a series of jobs ("goals") built by the **imd.fun** AI-worker swarm (IdentityMD).
Their outputs were reviewed, patched and continued in this repository.

---

## 2. Where everything is

| Path | What |
|---|---|
| `HANDOFF.md` | This page |
| `imd/ROADMAP.md` | Phases, open items, pre-mainnet checklist, v2 (token), **decisions log** |
| `imd/tessera-mechanics/README.md` | How the system works now, what contracts/off-chain parts are still needed, approved decisions |
| `imd/tessera-mechanics/GAPS.md` | Design vs site inventory: missing pieces per screen, unbuilt screens, build order |
| `imd/tessera-mechanics/{A,B,C,D}-*.md` | Four review reports (contracts, storage, social/data, clients) |
| `imd/e2e-sepolia/` | First end-to-end test on Sepolia (`REPORT.md`) and **`signing-proxy.py`** (the only thing that reads a private key) |
| `imd/goal4-e2e/REPORT.md` | Archiver (Goal 4) end-to-end run on Calibration + Sepolia |
| `imd/hf-archive/` | How a Hugging Face model is archived (pipeline description + the SmolLM2 pilot files) |
| `imd/testnet-seed/` | Testnet data: `REPORT.md` (all txs), `seed.json` (tx hashes, PieceCIDs), exact on-chain `bundles/`, `eval/` |
| `imd/goal*-*.md`, `imd/job2-*.md` | The original briefs sent to imd.fun |
| `modelhub-cli/` | Python CLI, published as **`tessera-hub`** on PyPI (command `tessera`; `modelhub` still works) |
| `tessera-web/` | Static web app (Vite + React 19 + TS), deployed to IPFS. `RELEASES.md` lists every pinned CID |
| `research/` | Unrelated earlier research; not part of Tessera |
| `LICENSE` | Apache 2.0 (also `modelhub-cli/LICENSE`) |

### Build and test

```bash
cd modelhub-cli && python3.11 -m venv .venv && .venv/bin/pip install -e '.[test]' && .venv/bin/python -m pytest -q
```
```bash
cd tessera-web && npm ci && npx tsc -b && npx vitest run && npm run build
```

Last results: CLI 836 tests pass, `mypy --strict` clean, `twine check --strict` passes. Web: 782 tests pass,
build OK. (System Python may lack `eth_abi`; use a venv.)

---

## 3. Contracts (built by imd.fun, deployed on Sepolia, chain id 11155111)

Source: **https://github.com/identity-md-launches/launch-3792-deploy-goal-s-three-contracts** at commit
`26d45bc` (public). Foundry project: `src/`, `test/`, `docs/SPEC.md`, `docs/DEPLOY.md`, `docs/audit/`,
`launch.json` (deploy order and constructor arguments), ABIs in `abi/`. Copies of the ABIs used by the
clients are in `modelhub-cli/src/modelhub_cli/abis/` and `tessera-web/src/chain/`.

| Contract | Address | Owner | Notes |
|---|---|---|---|
| **ModelRegistry** | `0x733e096be00cd6c20ef0ee06258f4bf48ff3324b` | **none** (ownerless, immutable, no pause, delete, blacklist or upgrade) | The core. EIP-712 domain `ModelRegistry` v1 |
| **AgentReputationAdapter** | `0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026` | none | Links ERC-8004 agents' attestations and benchmarks to registry commits |
| **SecurityStaking** | `0xbdff2623234cc113f38011cffd5b0eb2c42a5ad5` | single wallet `0xf8ad…cdc7` (Ownable2Step) | **Frozen by design.** No stablecoin and no dispute resolver configured, so `stake`, `stakeWithTerms`, `fundBounty` revert. Uses the `BountyPool` library (`src/staking/BountyPool.sol`, not a separate deployment) |

### ModelRegistry in short

- **Repos** are identified by a lowercase, permanent **slug** (`owner/name`, archives use `archive/<hf-owner>/<name>`).
  `repoIdOf(slug)` → `repoId` (bytes32). A repo has `owner`, `pendingOwner`, `maintainer`, `roleEpoch`,
  `relation` (BASE, FINETUNE, QUANTIZED, ADAPTER, MERGE) and `baseRepoId` (lineage, the "model tree").
- **Commits** form a chain per repo: `pushCommit` (direct) or `pushCommitBySig` (EIP-712, relayed;
  `hashPushCommit` gives the digest, `nonces` the signer nonce). `headOf(repoId)`, `commitHashAt`,
  `commitHashesPage`, `getCommit(hash)` → `manifestCID`, author, parent, timestamp.
- **Roles:** the owner or the maintainer can push. `setMaintainer`; `transferRepoOwnership` + `acceptRepoOwnership`
  (two-step). Accepting clears the maintainer and bumps `roleEpoch`.
- **Listing:** `repoCount`, `repoIdsPage`, `derivativesPage(repoId)` (children in the model tree).
- A commit costs about 1.06–1.6M gas (strings stored on chain). Chain choice for mainnet is still open.

### AgentReputationAdapter in short

- `attest(...)` (integrity/claims) and `submitBenchmark(...)` (scores) against a commit, by an **ERC-8004 agent**.
  Identity and reputation registries are passed per call. Reads: `attestationCountOf`, `attestationIdAt`,
  `getAttestation`, `benchmarkCountOf`, `benchmarkIdAt`, `getBenchmark`.
- `submitBenchmark` needs a subject agent with a **different owner** from the evaluator.
- The testnet seed used the public ERC-8004 v2.0.0 registries on Sepolia: Identity
  `0x8004A818BFB912233c491871b3d84c89A494BD9e`, Reputation `0x8004B663056A597Dffe9eCcC1965A193B7388713`
  (evaluator agent #12938, subject #12939).

### SecurityStaking in short

Commit-reveal challenges with a bond, 70/20/10 slash split, N-of-M EIP-712 verdicts. Owner may only
`setTreasury`, `addSupportedStablecoin` (append-only), `setDisputeResolver`, `tuneEconomicParams` (bounded).
**Open review items before it can ship: REL-01, same-commit voting, SS-02 residual, SS-06.** The web app shows
a permanent "frozen" banner; the CLI blocks writes unless `--force-v1-staking`.

### Contracts still to build (approved plan, see `imd/tessera-mechanics/README.md`)

| Contract | Chain | Purpose | Phase |
|---|---|---|---|
| `TesseraPointers` (ownerless, tiny) | Sepolia, later mainnet/L2 | Latest signed details link per repo, write-once model/dataset **type**, "withdrawn version" flag, wallet → profile link, indexer Merkle anchors | 2b |
| `StorageFund` | Filecoin EVM | Per-repo storage payer with no withdraw; anyone can top up; bonded keeper bots renew/repair | 3 |
| `ClaimEscrow` (optional) | Sepolia | Safer claims of archive mirrors by original authors | before mainnet |

---

## 4. imd.fun goals (where each part came from)

All repos are public under `github.com/identity-md-launches/`.

| Goal | Repo @ commit | What | State |
|---|---|---|---|
| Goal 1 | `launch-3792-deploy-goal-s-three-contracts` @ `26d45bc` | The three contracts above, deployed on Sepolia | Done; e2e tested (`imd/e2e-sepolia/REPORT.md`) |
| Goal 2 | `goal-3795-build-python-3-11-cli` @ `48cec2e` | Python CLI: manifest, pin, repo/commit (direct + EIP-712), staking status | Done; heavily extended here in `modelhub-cli/` (torrent, Filecoin, `hf import`, `pull`, `verify`) |
| Goal 3 (job 489c3d9c, change f89494b6) | `goal-3809-build-modelhub-web-static-ipfs-deployabl` @ `4056e5b` | Static IPFS web UI | Done; imported and fully restyled here as `tessera-web/` |
| Goal 4 (job d8424b59) | `goal-3813-build-modelhub-archiver-python-3-11` @ `06918c0` | Hugging Face archiver (budget caps, Filecoin, registry) | Done, judge accepted; e2e passed (`imd/goal4-e2e/REPORT.md`). Not running on a schedule yet |

Token and governance are **v2** (after mainnet), see `imd/ROADMAP.md`.

---

## 5. What is live now

**Sepolia registry: 17 repos.**
- 9 real Hugging Face mirrors under `archive/…`: SmolLM2-135M-Instruct, its GGUF quantizations and a LoRA
  adapter, timm resnet18 / mobilenetv3 / efficientnet_b0, yolos-tiny, whisper-tiny, distilbert + its SST-2
  fine-tune, opus-mt-ar-en, all-MiniLM-L6-v2.
- 3 test publishers from fresh wallets (`mira-labs/…`, `nadia-dev/…` with 3 versions, `oasis-ml/…`).
- 2 early e2e repos (`e2e-test/demo-base`, `demo-ft`).
- First evaluations (SST-2 accuracy 91.06%, CPU latency, integrity), a maintainer change and a two-step
  ownership transfer, and a deliberately bad HTTPS mirror (efficientnet) that clients detect and route around.

Every repo was pulled and verified with `tessera pull` / `tessera verify`. Details: `imd/testnet-seed/REPORT.md`.

**Storage:** files on Filecoin **Calibration** (2 copies, providers `calib.ezpdpz.net` and `calib2.ezpdpz.net`,
which allow browser CORS + Range), manifests pinned on **Pinata**, torrents created (no permanent seeder yet).

**Web app:** latest pin `bafybeifxzn7ww2el5rpipm4fmjoxl333uanyu3d7uyuirzhpoq7e2hnz5e`.
Open it via `https://<cid>.ipfs.dweb.link/` (subdomain gateway). Path gateways like Filebase add a CSP that
blocks the RPC; Pinata's gateway refuses HTML. Long-term: an ENS name + eth.limo. Release history: `tessera-web/RELEASES.md`.

**PyPI:** `tessera-hub` 0.2.0 is ready. Publishing is by GitHub Actions Trusted Publishing
(`.github/workflows/publish-tessera-hub.yml`, triggered by tag `tessera-hub-v*`, environment `pypi`).
**Waiting on the owner** to create the PyPI pending publisher and the GitHub `pypi` environment; see
`modelhub-cli/docs/release-pypi.md`. Don't push the tag until the owner says so.

**Design:** brand book, design system and 16 screens were made as claude.ai artifacts by the previous session
(Design System: https://claude.ai/artifact/MNvoEm6Me3aeRjyExsmtPE, canvas "Tessera, hub redesign":
https://claude.ai/artifact/RGDvZ12q2byvQzi5estSrH). They may be private to the owner. Tokens used in code:
lapis `#2140b5`, vermilion `#e0482a`; fonts Schibsted Grotesk, JetBrains Mono, Readex Pro (self-hosted);
availability strip always in the order BitTorrent, Filecoin, Arweave, IPFS, HTTPS mirror.

---

## 6. Wallets (public addresses only)

| Role | Address |
|---|---|
| Main testnet wallet (publishes archive mirrors, pays Calibration storage) | `0x4b91078b2374c956A65F7Af0999CaE0a935E6821` |
| Test publisher W1 (created `mira-labs/…`) | `0x314fa29556383B326cD71196302A381Eed306A9f` |
| Test publisher W2 (`nadia-dev/…`, was maintainer of `mira-labs/…`) | `0xf298A855dE81d3De359A3347f1447E8055210AEA` |
| Test publisher W3 (`oasis-ml/…`, current owner of `mira-labs/…`) | `0x4B70994428436d76B230b25D849b8E18d422312E` |

**No private key is in this repository, and none may ever be added.** The main key is given to a session by
the owner as the environment variable `TESTNET_KEY`. The CLI never holds a key: with `--send` it asks the RPC
endpoint to sign, and `imd/e2e-sepolia/signing-proxy.py` plays that wallet on 127.0.0.1, reading the key from
the environment. The three test-wallet keys were kept only in the previous session's temporary scratch space, never in the
repo; assume they are lost and make new test wallets if you need them (fund each with a few cents of Sepolia ETH).

---

## 7. Rules (from the owner, in force for both codebases)

1. `TESTNET_KEY` may be used for **Sepolia and Filecoin Calibration testnet** transactions only. Never print it,
   log it, or write it to a file; only the signing proxy reads it.
2. **No mainnet transaction of any kind** without the owner's explicit permission. That includes setting an ENS
   contenthash. The owner plans to buy a `.eth` name (`tessera.eth` is taken; `tesserahub.eth` was suggested)
   and set the testnet wallet only as its ENS **Manager**.
3. The repo is **public**. Never commit keys, personal data or the owner's email.
4. Don't send paid or signed imd.fun orders on the owner's behalf. Draft them for the owner to send.
5. Don't put review findings or new ideas on the roadmap until the owner decides. Present options with pros,
   cons and a recommendation; log only approved decisions in `imd/ROADMAP.md`.
6. Don't open a pull request or push to `main` unless the owner asks. Commit on the working branch.
7. In `khaed1/Tessera`: never push to `main` or merge a PR without the owner's explicit approval; work on a feature
   branch and let Azure CI run. Don't claim CI passed unless the check shows success on that exact commit.
8. The owner writes Egyptian/Gulf Arabic (sometimes English). Answer in the language they used.

---

## 8. Decisions already made (2026-12-19)

- Name **Tessera**; the redesign and design system are the base. Logo simplification and polish come later.
- Model details and profiles: **hybrid**. Free signed EIP-712 JSON docs on IPFS, plus the small ownerless
  `TesseraPointers` contract.
- Community: **Nostr**, with indexers keeping copies on IPFS (Phase 3).
- Archive repos: owned by a **Safe multisig**, the archive bot is only maintainer; `ClaimEscrow` later.
- PyPI: **`tessera-hub`** (installs `tessera`); a PEP 541 request for `tessera` in parallel.
- Licence: **Apache 2.0**.
- Storage: torrent (free, needs seeders) + Filecoin (paid, provable) + IPFS for manifests; Arweave optional.
- Archive only allowlisted licences, under `archive/<owner>/<name>`, never the original name.

---

## 9. Next steps

From `imd/tessera-mechanics/GAPS.md` section 5:

1. **Phase 2a (next):** connect wallet; publisher profiles (read-only first, then edit); move archive repos to a
   multisig owner; add a model/dataset **type** to the manifest, then datasets. The ownership-transfer screen must
   warn that accepting removes the maintainer.
2. **Phase 2b:** `TesseraPointers`, owner editing of details, web publish wizard, claim flow, open indexer
   (signed IPFS snapshots; also fixes the slow first load of the Models list).
3. **Phase 3:** community on Nostr, storage plans / `StorageFund`, configure staking bonds.
4. Ongoing: permanent torrent seeder, a second pinning service, run the archiver on testnet for a while, PyPI
   release, ENS name.

## 10. Known issues

- Models list first load is ~18 s (the Pinata gateway is slow per manifest); repeat visits are ~1 s (manifests
  kept in IndexedDB and re-hashed against their CID).
- The CLI tries HTTPS mirrors before Filecoin; the web app tries Filecoin first.
- Filecoin pieces can't be smaller than 127 bytes; tiny files are skipped there and pinned on IPFS instead.
- Hashes are per file, not per piece; files above ~2 GB should go through the CLI, not the browser.
- Some upstream model cards lack metadata (opus-mt has no task or language; the Swedish LoRA says `language: is`).
- One web test (`reputation.test.tsx`) failed once under load and passed on reruns; watch for flakiness.
- `modelhub-cli/pyproject.toml` project URLs point to `main`, where the code isn't yet: merge the branch to `main`
  (or change the URLs) before the first PyPI release, or the PyPI page links will 404.
- `modelhub.imd.site` is still 404 (pending with the imd dev).
