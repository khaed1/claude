# Tessera Job 6.3 — independent admission re-review

**Verdict: HOLD.** Two unresolved **Medium** findings determine it: **POL-1**, suppression of an earlier valid scheduled policy by a later unsupported legacy row; and **RL-3-R**, replacement state crossing independent recusal sources. No unresolved High was established. The original CC-1 global outage, CC-2 identity contradiction and CC-4 unbased Core admission are fixed. RL-3 is partly fixed. Lows and incomplete coverage do not independently justify HOLD.

Review only, including unchanged admission code. No product source changed. Supplemental probes are embedded; candidate tests/dependencies are pinned. Supplied, fresh and static evidence are distinguished. No hosted CI or native PostgreSQL claim.

## 1. Identity and review basis

Fresh checks confirmed `b01-candidate` before code execution. [Release][release] companion: **`c1a36b932a7c7806fcf0028701bfb1ebc32aaafb`**, originally resolved from `claude/kind-shannon-ipnors`.

| Check | Required and observed |
|---|---|
| Repository / base | `github.com/khaed1/Tessera`; `041155b02966ef9fd45548c729a893211d680340` |
| Candidate | `1ab6b934103afcc72d7fd3659e297084303b39df` |
| Complete parent list | Only the base above |
| Fetched and independently patched tree | `fe8ecf46fa41e948857c000b0c329bb316d879ca` |
| `SHA256SUMS`, 183 bytes | SHA-256 `123d22fb4f199b7fc61c2bdb8d8bf245cdb81cf315d03c869b5c35b8bc0f9a6e` |
| `tessera-job-6.1-r5.bundle`, 347102 bytes | SHA-256 `9d6d2d8b34746cdf7dca69639aa66518f9dc93d3dffc9e684b5ac6a9d51b5f75`; manifest match |
| `tessera-job-6.1-r5.patch`, 1333217 bytes | SHA-256 `cbeccafef097ca84c478aeda8ad2dd8b3504d6962def71d47c62475a5f3dbe14`; manifest match |
| Bundle | `git bundle verify`: exit 0, sole prerequisite the base; fetching local `refs/heads/job61-r5-release` gives the candidate |
| Patch | Fresh index: `read-tree BASE`, `apply --cached PATCH`, `write-tree`; exact tree above, one EOF blank-line warning, no rejected hunk |

Attached `legacy/setup.sh` reproduces acquisition and both constructions, plus round 4 (`1bf63b588d883a14a4b1ca1bceada47b9910ff75`, tree `f18cdfc2c1963a8e68cc539d51619dc8a66cf0c1`). File:line citations address the bundled candidate; historical review lines address round 4.

[Contract 3][contract] **§§28–43, lines 1022–1565**, was read in full and is unchanged from base. [Job 6.2][prior], [HANDOFF Job 6/6.1][handoff] and earlier repair rulings supply historical attribution and accepted limits. Goal `trunk` is null. All 30 handed input SHA-256 values matched.

## 2. All 25 earlier findings

**Fixed** is limited to the reported behavior. **V** is attached `suite.sh`, running unchanged r7 curation/held/recusal/time, history, outcomes and authority tests: **228 passed, zero failures/skips**, freshly run. Independent counterexamples still stand. Input labels identify supplied results. Paths: **P/** = `src/persistence/`; **A/** = `src/admission/`; **R/** = `src/contracts/canonical/admission/`.

| ID | Status | Probe → observation; candidate location |
|---|---|---|
| CC-1 | **Fixed** | b03/V: unsupported writes invalid/no append; legacy fault isolated. `R/instant.ts:31–74`, `A/current.ts:524–527`. Scheduling remains POL-1. |
| CC-2 | **Fixed** | b15 C5/R6/V: wrong model/version publication invalid; recused actor hidden/denied; consistent control works. `P/admission-store.ts:84–122,157`, `admission-held.ts:261–288`. |
| CC-3 | **Fixed** | b13 C1/V: sole unknown/failed/unconsidered positive eligibility invalid; met/pending controls pass. `R/rules.ts:299–305`, `P/admission-archive.ts:274`. |
| CC-4 | **Fixed** | b05/b04-basis/V: opaque-only Core/both/partial/superseded-to-Core invalid; identifiable bases restore. `R/rules.ts:316–343`, `P/admission-decisions.ts:59–69,110`. |
| CC-5 | **Fixed in tested scope; prior dismissal upheld** | Attached reconstruction: duplicate label/distinct revisions, exact advice/policy pins, restore exact. `A/current.ts:672–680`, `P/admission-store.ts:125–162`. No original probe attributed. |
| CC-6 | **Fixed** | b13 C4/V: changed reaffirmation invalid; true reaffirmation and supersession work; prior unchanged. `R/rules.ts:307–314`, `P/admission-archive.ts:224–227`. |
| CC-7 | **Fixed live** | Independent b14 A1–A5/C6, curation probe/V: one-file Core/package-wide partial trigger succeeds; own allowance invalid, lifted trigger stale. `P/admission-curation.ts:176–190`. Replay: RP-6. |
| CC-9 | **Fixed** | b13 C8/V: archived subject change invalid/no append, old record current; same-subject/pre-decision/post-decline controls work. `P/admission-curation.ts:98–123`, `admission-archive.ts:198–205`. |
| CC-10 | **Fixed** | b14 B/V: scope, coverage, download, file state, disclaimers match stored get/CLI records. `A/views.ts:165–174,398–402`. |
| CC-11 | **Fixed** | b14 C1–C5/V: query labels cannot stamp freshness; last committed position/time used. `A/views.ts:189–201,303–312,404`. |
| RL-3 | **Partly fixed** | b03/attached rl3/V: single-origin actor exclusion stops after one hop; R1 still admits without designation. `A/current.ts:293–315,343–347,407–420`. |
| RC-1 | **Fixed** | b15 R1/V: wrong release/version, including release-only owner mismatch, invalid; controls work. `P/admission-store.ts:84–92,106–122`. |
| RC-2 | **Fixed** | b15 R2/V: unresolved-owner version under resolved model invalid; honest unresolved subject works. `P/admission-store.ts:119–121`. |
| RR-1 | **Fixed** | Attached boundary/V: +1 ns/2099 versus own receipt archive-invalid/zero rows; equality/−1 ns exact, independent of import clock. `P/admission-archive.ts:165–167`, `admission-private.ts:75–115`. |
| RR-2 | **Fixed** | b17 38 checks/backend/V: publisher/assessor/recorder mismatch denied live and archive-invalid in replay; matching import exact. `P/admission-archive.ts:168–171`, `admission-curation.ts:110,136–137`. |
| RO-1 | **Fixed for held targets** | b15/V: dependent reassessment/withdrawal hidden, publish/reject denied in either arrival order once target exists. `P/admission-held.ts:237–252,610,640,669,692`. |
| HO-1 | **Fixed** | b04 original A/attached collision/V: whole submitter replies equal on free/occupied references. `P/admission-held.ts:492–528`. Lost work: COLL-1. |
| HO-2 | **Fixed** | b16 agreement/V: promoted retry from held/rejected/withdrawn adds one revision/operation/event and lists published; receipt stable. `P/admission-ledger.ts:229–256`, `admission-held.ts:319–340`. |
| HO-3 | **Fixed** | b16 size/V: R−1/R receive/publish; R+1 immediately limit-exceeded/no queue/public write. `P/admission-held.ts:360–374`, `P/limits.ts:135–145`. Prior severity ungraded. |
| HO-4 | **Fixed for query distinction** | b16/V: first-withdrawal PGlite counts equal at 1/5 copies; received/marker parity, retry adds none. `P/admission-held.ts:415–432`, `intake-state.ts:819–828`. |
| AV-1 (=RD-1) | **Fixed** | b14 CLI C6/V: list/admission/archive inspection uses source-ledger time, exits 0. `P/memory-store.ts:225–231`, `src/cli/inspect.ts:158–163`. |
| EF-4 | **Fixed** | b14/V: four raw-reader warnings; grep exits 0. `docs/intake.md:292–295`, `docs/persistence/README.md:446–449`, `P/contracts.ts:578–589`. |
| CAL-1 | **Fixed** | b17/attached boundaries/V: seven pure fields; live +1 ns invalid/no writes, equality succeeds. `R/instant.ts:47–63`, `P/admission-private.ts:75–114`. |
| HR-1 | **Fixed, reconstructed** | b03/attached hr1: synthetic grant/seal match refused, zero writes; clean/release/retry controls pass. `P/admission-private.ts:128–158`, `admission-curation.ts:70–73,245`. |
| HR-2 | **Fixed, reconstructed** | b17/attached boundaries: introduced decision-ID match invalid for decline/Core, distinct clean revision isolates guard; clean controls round-trip. `P/admission-private.ts:128–263`, `admission-operations.ts:181–189`. |

Refusals above had no public append. RC/CC-2 adverse subject replay and b17's RR-2 mismatch matrix are direct-validator checks; matching imports are actual imports. Later stale-revision alone does not establish recusal. Old probes can assert the defect (`DIFF`/`claim FAILED` then means repair); held-state pins the old tree and CC-4 fixtures gained completeness evidence. HR-1/2 lack the original b13 source. HO-4's 14/22 counts come from repair logs; no timing guarantee. Queue migration was not tested. Mixed met/unknown criteria remain explicit and bounded (no all-of rule). **CC-8 is deferred and excluded.**

## 3. Medium findings

### POL-1 — open: an earlier valid schedule never activates

**Location:** `src/admission/current.ts:514–528,672–680`; replay `src/persistence/admission-archive.ts:176–184`. **Requirement:** §39.2 and the task's explicit earlier-valid-schedule clarification.

The scanner visits policies in publication order. A valid due schedule sets the selection; the later unsupported row deletes it at line 526 on every scan. Blocking an already-active fallback is safe; also blocking required future activation is the defect. Changing policy IDs within the collection does not avoid it.

**Precondition/probe:** a legacy store with a valid future policy followed by an unsupported publication in the same collection. Fresh writes refuse it. Attached `legacy/legacy.mjs` creates real round-4 PGlite histories through authorized operations and reopens them with round 5. No row injection. `cases.sh` covers all four forms, separate IDs and histories that used the schedule.

**Output**, b19 and fresh rerun (labels group transcript lines; selection is Core/affected/third):

```text
clean: before 1/3/2 base succeeded
clean: at 1/4/2 scheduled succeeded Core succeeded third succeeded
legacy: before 1/-/2 base stale-revision
legacy: at 1/-/2 scheduled stale-revision Core succeeded third succeeded
legacy: after 1/-/2 scheduled stale-revision
legacy: repair 1/7/2 new succeeded
```

Every legacy form fails at activation and +1 ms. b10-policy-order independently failed 6/34 comparisons. Old fallback stays blocked; other collections operate; affected policy use stays closed.

**Backup impact, counted once:** nine histories produced 23 archives: six clean imports succeeded, 17 legacy imports failed atomically. Four further exports failed without an archive. Round-4 decisions under the valid schedule in space/compact cases make round-5 export fail, including after correction. Whole-history validation (`src/persistence/export.ts:125–126,181,301–309`) can therefore prevent backup of later unaffected work. Returned archives also face the supported-time import guard at `export.ts:249`. Counts were freshly reproduced; failed exports are not import attempts.

Medium: legitimate scheduled work and upgrade/backup are impaired. Legacy prerequisites, local live scope and later-publication recovery bound impact; no unauthorized admission or destruction demonstrated. Unsupported-time import refusal itself is bounded. **Repair direction:** distinguish old fallback from valid scheduled activation and apply the same ordering on replay, including previously-used schedules.

### RL-3-R — open: replacement state loses its original conflict

**Location:** `src/admission/current.ts:314–315,343–347,407–420`; live `src/persistence/admission-operations.ts:99–116`; replay `src/persistence/admission-archive.ts:243–252,266–270`. **Requirements:** §§33.2–33.3,40 and original-source/one-hop ruling.

The index limits excluded actors to originals but reduces originals to actor IDs, admits other reaching peer entries for those actors, then takes the latest replacement per actor. It retains no original-conflict link for a peer disclosure.

**Probe:** attached `rl3/rl3.mjs` R1. A self-recuses on X1/not-required and X2/pending. T relates only to X2. Authorized unrecused B publishes bridge G related to X1 and T and repeats X1's entry there. B can admit T without designation. No grant is forged; an additional governance constraint is removed.

**Actual memory output**, freshly repeated; b03 also observed these effects on PGlite:

```text
PASS R1 none: B admits T with no replacement designated: want denied, got denied [r19>19 o13>13 e19>19]
PASS R1 disclose on X1: B admits T with no replacement designated: want denied, got denied [r21>21 o15>15 e21>21]
FAIL R1 disclose on G: B admits T with no replacement designated: want denied, got succeeded [r21>23 o15>16 e21>23]
FAIL R1 disclose on G, restored: B declines T: want denied, got succeeded [r21>22 o15>16 e21>22]
FAIL R1 Tessera Core, host names B, disclose on G: B admits T: want denied, got succeeded [r21>23 o15>16 e21>23]
```

A stays excluded; self-designation/restatement controls are denied. Restored decline exercises assignment without assuming private coverage survives. R2's unrelated freeze and R3's lost designation are Low manifestations of this cause, not separate findings. They also occurred on round 4. RL-1/2 do not authorize cross-source replacement.

Independent attached `replacement/check.mjs` tests only the gate, not admission; fresh exit 1:

```text
Z: A-eligible latest C-decline C-defer
single true none true true
before false designated true true
after false pending false true
stable false
```

The larger probe exits 0 despite mismatches: without optional old-build checks, fresh memory gives **85 as wanted, 6 not**. Medium reflects durable admission without required designation, bounded by existing decide authority, retained history and A's exclusion. **Repair direction:** preserve origin and resolve assignments per conflict; unchanged disclosure must not advance unrelated replacement precedence, on write or replay.

## 4. Choices 3a–3d

| Choice | Judgment |
|---|---|
| **3a** | Refusing leap seconds, space-for-T, `+05`, `+0500` is an **acceptable format limit**. Bad legacy row blocks old active fallback locally; Core/others stay usable and affected policy use stays safe. Failure of earlier valid scheduled activation is **POL-1 Medium**. General unsupported-time import refusal is bounded; previously-used schedule export failure is POL-1's additional impact. |
| **3b** | **Acceptable compatibility boundary.** Core basis is checked on write/replay, not generic reads. Direct/review-backed/own-intake completeness bases work; disagreement is permitted. Legacy unbased Core stays readable/current/allowed, but round-5 export may fail and a real old export fails import atomically. Linked correction preserves invalid history and does not restore exportability. Attached basis probe: 35 cases, freshly repeated; no fabricated archive. |
| **3c** | **Real Low COLL-1.** Privacy of occupied references is restored, but even a first-use actor cannot test private global uniqueness or repair discarded work by exact retry. Publication still needs a curator; candidate publication is not admission. |
| **3d** | **Acceptable bounded limit.** Declared and owning models govern held recusal before subject validation. No public identity or new recusal source is created; inconsistent subjects cannot publish. b04-relation 29 cases/backend, b15-subjects and V support this. Before a target exists at all, relation is unknown and dependent publication remains stale. |

## 5. Other findings

### COLL-1 — Low, open: acknowledged withdrawal is discarded

**Location:** `src/persistence/admission-held.ts:518–537`, retry `501–505`, publication `643–678`. **Basis:** §§35–36,42 and the private-withdrawal closure promise. A occupies a private reference; B's valid first use stores only a digest and returns received before storing B's request or applying its withdrawal. Retry keeps returning received.

Attached `collision/collision.mjs` compares identical B requests in stores differing only in A's prior occupancy. Whole submitter replies match. b04 and fresh memory/PGlite output:

```text
withdraw free B/shared/applied,B/target/withdrawn digestOnly=false target publish=invalid/invalid-request publicB=false retry=received end=B/shared/applied,B/target/withdrawn
withdraw occupied A/shared/held,B/target/held digestOnly=true target publish=succeeded publicB=true retry=received end=A/shared/held,B/target/published
```

Candidate publication is not admission. Exact collision and curator publication bound risk; fresh references recover lost submissions. No A record is displaced or unknown seal recovered. Refusal to reuse predates round 5; silent acknowledgment is new. Preserve uniform replies while retaining per-actor work/withdrawal effects.

### RMA — Low, open: Registry assessment traceability

**Location:** `src/contracts/canonical/admission/rules.ts:162–164,331`; `src/persistence/admission-decisions.ts:59–69`; `admission-archive.ts:38–43`. **Basis:** §§29(5),30.5. b11-record-model and attached `records/check.mjs`, freshly repeated on both stores:

```text
registry 1 evidence 0 0 0 coreRecords 0
registry 2 evidence 1 0 0 coreRecords 0
```

Numbers after evidence count assessment/review/finding references. Policy criterion, rationale and an opaque evidence handle suffice in the first case; the second identifies a portfolio assessment. The Registry exemption removes intake, not assessment traceability. This does not prove nobody evaluated the material; prose/outside evidence may do so. Acceptance cannot reliably distinguish that basis from an ordinary evidence handle. Selection accountability is weaker; no Core/file permission follows. Inherited behavior, separate from fixed CC-4.

### RP-1–RP-6 — Low, open: structural write/replay discrepancies

**Source-supported gaps, not observed successful inconsistent imports.** All require a trusted archive importer. F13/N7 bounds authenticity; these gaps concern computable public facts. Schema, ordered append, receipts, digests and structured links remain enforced. No live authority gain was demonstrated. A shared prefix-aware validator is the repair direction.

Attached `public/public-links-source.mjs --details` prints pinned definitions/delegates; runtime companion tests live refusals/valid import. `curation/curation-parity.mjs` compares guards and tests valid trigger history. Sources: b12-restore-parity, b18-public-links, b18-curation, b14-views. P/ and A/ expand as in §2.

| Finding / clauses | Live versus replay; reproducible output |
|---|---|
| **RP-1: predecessor submitter**, §§30.1,36,39 | `P/admission-curation.ts:114–123` compares previous submitter; `admission-archive.ts:198–205` does not. Its `162–175` receipt attribution is a different fact. Source: `submitter: definitions=4 calls=267 guards=109`; runtime `public-links-3: denied; public=0/0/0`, valid revision/import succeeds. Former PL-1. |
| **RP-2: advice policy**, §§30.2,30.4–5,30.7,36 | `P/admission-curation.ts:145,150–159` checks offered classes, criterion kind, review-cited assessment currency; `admission-operations.ts:106–114` binds cited review policy. `admission-archive.ts:176–185,224–275`/`admission-store.ts:149–161` lack these. Curation R1–R4: `LIVE-ONLY`; positive eligibility/decision-class controls present in both. Merges RMB/M-4 R1–R4. |
| **RP-3: non-Core intake/Finding assurance**, §§29(13),30.5,36,38 | Live `P/admission-decisions.ts:85–91`, `A/gates.ts:69–122` verifies complete intake/public Finding membership. `P/export.ts:263–272` invokes full reader only for Core; `admission-archive.ts:38–43` returns early otherwise. Source groups intake=11/findings=5 definitions; live omitted/foreign Finding cases -10/-11 invalid/no writes, valid -12/import succeed. Parts/digests and structured Finding existence ARE checked. Former PL-2. |
| **RP-4: embedded references**, §§29(13),30.5,39.1 | Live `P/admission-curation.ts:57–69` scans record+operationRef for revision/Finding tokens case-insensitively; replay `admission-archive.ts:159–161` scans record-only lowercase Finding. Source: `embedded: definitions=3 calls=149 guards=54`; dangling live text/ref cases invalid/no writes, existing-reference control succeeds. No private leak proven. Former PL-3. |
| **RP-5: allowance prose**, §§32.5,37.1–2 | Live `P/admission-curation.ts:81–85` refuses lone URL/bare public wording; replay lacks it while keeping evidence/insufficient-evidence checks. Curation R5: `live: CU:82`, `replay: NONE => LIVE-ONLY`. No permission change via actual inconsistent import demonstrated. |
| **RP-6: trigger applicability**, §§35–37.3,39 | Live `P/admission-curation.ts:176–188` checks governing determination, Core overlap/not original allowance and latest non-Core head; replay `admission-archive.ts:220–223` checks prior link/participation only. R6–R8: `LIVE-ONLY`; live restriction trigger succeeds, own allowance invalid, lifted trigger stale, valid round trips identical. Merges CC-7 replay/M-4 R6–R8. |

Fresh summaries: `pinned source comparison: 40 definition visits; schema predecessor/reason dependency verified; exit 0`; `live-only rules: 8`. Counts locate evidence; delegates were reviewed. M-5 is refuted by recorder checks in `recusalEntriesAllowed`. Positive round trips do not prove negative-import acceptance/refusal.

### CF-1 — Low test-breadth advisory, not a product defect

`test/support/admission/history.mjs:107,127,252,305` is narrower than §41.11/12/17/19. Fresh `scope-check.mjs`, exit 0:

```text
CF-1 source: 11 deferred; 12 declined; 17 saved object; 19 declined
Conflict evidence schema: minItems=2; uniqueItems=true
```

Last worker reports 8 added controls/backend (admitting outcomes/older restored copy), all pass. Their c41-lib/c41-controls source was not handed: not claimed attached or rerun. CF-1 is shipped coverage only. `schemas/admission/admission-record.v1.schema.json:393–400` requires two distinct references, refuting an earlier arity claim; representing both sides remains human judgment.

**Info:** strict timestamp spelling also covers acts (`R/instant.ts:31–74`); trusted clocks require canonical UTC milliseconds (`P/contracts.ts:84–86`, `authz.ts:31–34`). Legacy “reads but will not restore” descriptions omit possible export failure (`P/export.ts:181,305`), demonstrated by POL-1/3b. RR-2's analogous export consequence is static here.

## 6. Whole-domain coverage

**§§28–32:** b11-record-model, b13–b15/V cover nine record types, distinct Core/Registry promises, scope/coverage, file state, policy/advice pins, dual links and identity/intake gates. RMA remains. Portfolio/funding judgments are governance duties; conditional D-04 observation/intent links remain an integration limit.

**§33:** b11-authority-scope/V confirm configured Core authority and action/collection/time plus transaction checks. Seven unsupported delegation filters were rejected; start allowed/end expired. Collection-wide office authority is bounded; finer delegation unavailable. Prose disclosure alone is not machine recusal. RL-3-R remains.

**§§34–39:** b11-lifecycle/b16/V cover eight outcomes, correction and separate access/history. b21-appeal on both stores retains both dissents and Core after appeal; submitter correction is denied, authorized correction makes Registry current. Both stages restore/re-export identically; seven links checked (refreshed updatedAt excluded). D-01 reassessment remains a separate workflow duty. POL-1 qualifies schedules.

**§§40–43:** V covers explicit failures/retry and all 20 conformance cases. The final worker reports 16 isolated §41 + 36 other PGlite passes and 8 extra controls/backend; CF-1 bounds shipped tests. b02-contract/domain reviews map ownership/privacy/history/freshness. Cross-domain flow was tested in parts, not end-to-end preservation/retrieval.

Sealed guards and uniform replies hold within tested limits; Core authority remains separate from imported attribution. Act times bind to their own receipts, with policy starts separate. Original-source replacement and replay parity remain incomplete as reported.

Accepted unchanged limits **F9/N4, F11/F12, F13/N7, held-state loss, N6, RL-1/RL-2** are not recounted. **CC-8 is excluded.** Candidate publication is not admission.

## 7. Reproduction and evidence limits

The Base85/XZ JSON embeds **complete executable sources**. The Python extractor executes nothing. Candidate dependencies are vendored in the verified release; no transient worker file is needed. Only source acquisition needs network. Declared toolchain: Node 24.21.0/npm 11.19.0. Write-up builds passed despite an engine-version warning.

In fresh extracted `legacy/`, run `bash setup.sh` to verify/build both releases as `v5`/`v4`, then `bash cases.sh` for nine histories. Set C/O/A to absolute built v5/v4/extracted attachment paths. From C, commands below reproduce the remaining checks; all data are synthetic. Use a disposable task-local TMPDIR if required.

```sh
bash "$A/suite.sh" "$C"
for b in memory pglite; do
  node "$A/rl3/rl3.mjs" "$C" "$b"
  node "$A/rr1/boundary.mjs" "$C" "$b"
  node "$A/hr1/hr1.mjs" "$b"
  node "$A/receipts/receipt-boundaries.mjs" "$C" "$b"
  node --input-type=module - "$b" < "$A/public/public-links-runtime.mjs"
done
node "$A/collision/collision.mjs"
node "$A/basis/basis.mjs" "$O"
node "$A/decisions/cc5-reconstructed.mjs" "$C"
CC5_BACKEND=pglite node "$A/decisions/cc5-reconstructed.mjs" "$C"
node --input-type=module < "$A/records/check.mjs"
node --input-type=module < "$A/curation/curation-parity.mjs"
node --input-type=module - --details < "$A/public/public-links-source.mjs"
node --input-type=module < "$A/scope-check.mjs"
node --input-type=module < "$A/replacement/check.mjs"
```

The final command intentionally exits 1 (`stable false`). RL3 exits 0 despite FAIL lines; optional fourth argument O adds old-build cases. Legacy/collision exit 0 reproduces observations, including defects. Other checks assert their stated controls.

**Fresh write-up checks:** identity/builds, nine legacy histories, 35 basis cases, 228 candidate tests; RL3 memory/independent gate; collision/records/curation on both stores; public source/memory; RR1 memory 45 cases; HR1 memory 15; receipt boundaries 32 groups per backend; CC5 memory; CF1 source check. Other backend/original-case results remain attributed workers' observations.

Probe sources: b19 legacy; b03 RL3/RR1/HR1; b10 replacement; b04 collision/basis; b11 records; b13 CC5; b17 boundaries; b18 public/curation. Only setup and new runners are adapted.

**Missing originals:** b13-historical-regressions, named b14-cc4/b04-assessment-basis, resolved-model b04-history, cc6-probe.mjs, an attributed CC-5 probe and last-worker extra conformance source. Ports/reconstructions are labeled; none was invented as an original. CAL-1's old Date.parse line tests JS rounding, not Tessera. Native PostgreSQL, races, timing noninterference, crash fault campaigns and legacy queue migration are not certified; HANDOFF hosted/native totals are not adopted. No missing source or result was fabricated.

**Reconciliation:** b01 establishes identity; b02-contract/prior are indexes, not verdicts. Primary b03/b04/b13–b17 results override partial root-rollup omissions of HR1/collision runtime evidence. Unflagged b14 independently replaces the flagged cc-7 result. b10/b19 resolve blockers; b11/b12/b18/b21 supply wider review. Earlier failed appeal setup supplies no code verdict. Goal notes record 22 settled batches, 50/50 accepted items, no pending work; administrative acceptance certifies no behavior.

The completion object is embedded because only this Markdown output is authorized. No new batches; historical brief previews are truncated.

```json
{"notes":"Review complete. HOLD for POL-1 and RL-3-R, both Medium. Missing originals and evidence limits disclosed; no product source changed.","spawn":[],"finish":true}
```

[release]: https://github.com/khaed1/claude/tree/c1a36b932a7c7806fcf0028701bfb1ebc32aaafb/imd/verification/job6-1/round5/release
[contract]: https://raw.githubusercontent.com/khaed1/Tessera/041155b02966ef9fd45548c729a893211d680340/docs/architecture/canonical-data-contracts-and-domain-interface-specifications.md
[prior]: https://raw.githubusercontent.com/khaed1/claude/c1a36b932a7c7806fcf0028701bfb1ebc32aaafb/imd/verification/job6-2/imd-report.md
[handoff]: https://raw.githubusercontent.com/khaed1/claude/c1a36b932a7c7806fcf0028701bfb1ebc32aaafb/HANDOFF.md


## Embedded probes

Save this extractor as `extract.py`; run `python3 extract.py report.md NEW_DIRECTORY`.
It verifies the decoded content and writes only regular source files under that new directory.

```python
import base64, hashlib, json, lzma, re, sys
from pathlib import Path, PurePosixPath
s=Path(sys.argv[1]).read_text()
b=re.search(r"```tessera-probes-b85\n(.*?)\n```",s,re.S).group(1)
raw=lzma.decompress(base64.b85decode("".join(b.split())))
assert hashlib.sha256(raw).hexdigest()=="4cb9efd60a161c4accda3080b345ca97fd40da4648ee9f7422deeb9a90d26447"
files=json.loads(raw)
assert isinstance(files,dict) and len(files)==17
out=Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=False)
for name,source in files.items():
    p=PurePosixPath(name)
    assert not p.is_absolute() and ".." not in p.parts
    assert isinstance(source,str)
    dst=out.joinpath(*p.parts); dst.parent.mkdir(parents=True,exist_ok=True)
    dst.write_text(source)
print("17 complete probe/source files extracted; digest verified")
```

```tessera-probes-b85
{Wp48S^xk9=GL@E0stWa8~^|S5YJf5;i-aaAYA}Gh>Ax74zOX@(^`b3i|iKkjy|0ijE3S4qbigE6)I(uTSU6oGD5V0<!zEdD8KW!@dfXO`aQ^Ck({6veE}3h(Apddus-gd3b<?8#h<yl&vKq#b36dkkf)WP?C^X#
p?zFnn5+*9*j;EmGJNG~&-G@Nm~+g7G=!^6s_|P<g*;4WGSf{t!)eOYdCn3wlYVM{_ZiKC*9DF4pLKrKv{l8l9VL6NNB?h%AE}sAMr70TEke^%`4>~YBaJHByNb|fb6MEW{TXivmgZ=7m$P`j(ac*ficbb%c;gc3
qYCF*pEuFfP5NBUI9ua1!mH3Rntp4uPbQ6N%+r?dmt}Ze5(EGU`FWU9Fhl!Jx7bkisuHsq5oNbQf<Y0>EK?lzMsK>J^7qdHQ-UbmaJ=lGe2}5uS7nfCE&jmd2ME(xTdYxgmII*{xq*P?3ciFiRU>O&rXK96u8cZ1
?N?rL?@a95geTJjST1HY4yAg3{Lh7PzU;?13)bhxt?m9-Tpkau+wB!g3ixMe;!qEhRptNX{s|ft;<mb`cBHREf;K*)x8>Ae2Cns6g>fe}?n3mM&Gs#b-7r78F&AeF_l}=h{FoDqgI_#oPvu~VYimjU+zRrnjz(Rh
GNljl_Qc7V%KeM5z-s@^B%4InqZ20$MnA;eBmJo4&H9z7Qjlsti09=HzYQK7rmn287l&G&r6JJHTWZKa$YmX1Glh-lCY3|sCI9)*(6GqbVgVQib0>@GtvD%ikv)pVRki<i_NZU~9p*H~SK)()4qW)V%lcwYy4XTG
{$NKA7Y^_th!AxLSZ`@tIY1oo>3hmN<VU}=6!Q8>r7+E$aheAE-5OC0ROsrg=kPm1MDMu&B~XA>+fwHE8qw|dt`w|ov)3yJN9K_$kXOpA=I2x0`w4hmL*5Nc4q*p*y$yOd)LGm$3HC4QCpdIql&L`Y8WTOrC_l@N
e4&tnV8n4>R%j%Bvfy=%a!S+=Hh2c`GpN}7)<}Gsh50B2jya7ujnJsJS=gsxx$2=2wzxehS|wiYjLRu&Cb?}w{zVk+%^FKYoUS*60M_!pGfx*Xms0ekP&_MMs8HdG$Vb1UKPs+xJ%YMw#Bo5fe>XlU>y(}5Op*b{
str!@Kq4W}mPw2p^&<3os>g*b?-7=YZIqx>mRHt8(E;vX{jTqXLfIBaQ;p>;O~xrCwTT{GM*Qiiqen^4zAaw&O@j6-Akrf74>*O#5joi<l6^71Uwp-dKn$cQ%js;}G%dAm8gKph<2IySqYeGOO0=hC3$CP!DE`Bz
OB!{Z6S?_G6}QUu<ust}_R)W}3K;ZxVebOU&#5dFc)OF1-^$2$xuK~@Tq>8vdV&0i`v9Z%O6_u|u2zUBsq>?}3ZlMxVLP6~#Ds*pMFi_A*47u}v@;S?ms=)bAlEey@N0E0H;)d|u)>kk)|)cbn)59(?<24N_)PXv
bX1+COPJ<I=L^bgsu$bCD_an@T%kszSy&e{Z=rj2Jm8YmW=4dFQ_El5Ty#7HDWO6FO0=0SdqBcm2MW_LMP3sA&QWruHBe+90sn8ZVz(1;gx&~=Qa!vkN|m5so4Xj_HP+TK<hmf@J~Z?>aOxm0e{xlqu_2H}s0D%U
@S^Ad^|weo&+1X&`^*7h>j2M^Smo!ip_Y;Iz2Z|=#CjGP7nMx(hW0Z0jd>go^)J@;<#2;8Is78x6k(Y{2MYW#SbJ>MlRFm~$2rKc_GB!Xt`w}<coCqu=EqZ(5I_EpAVoYJF3MYYg$&s~TpE%B6S4uKUUx6%Kq9*k
{*be$Ft^`PZ9J?eTJ14IRdv}70+Hh9t&0g0UTUhk&h(MPI)<$ihS-+hjQwaGRI&<`6w7r$EDL;r?^lQ>!+WAoW&;Xe(QA$o1edfEL@>{IF=H;xI3P2LbUB((O}<Gr=8`tJeZS98NU`cn`EzieCthHh3s^upc98v(
ozUMoyBJOLUPC3V$7733mYhKzNOwvW`nvOsB%cCbf__i;&RSuI=J*rq?(9MpY<M8hU7f*`LW;syK3vtIiDItQClBFCPo-vT4mx!KGB%gPR-w0NAOY7kx96&EOoIIcm7@?bO5am8>a1Wc&P5e(Sj<goC$x<1j356H
wmJPq(fRvVGuCz7>90CMQm=2}P#-2M6XZ8#YxXhG(z~E2y*{aEU_2nPkf#JDc^kp&%sfhrpvo`*BItxUKKRX-&uo}4@U5u88mdJ8Tk<ptTbUT`UyX3bn)S@UsiH@!PgA<>uw^n=wx4o?lLES^AzS)4`x*K)FsqYT
){0r#W<_q=XPUX4-!MW!no^2o4^ak<UwIGGD)k`DJ7f5<rHx4ND);kndyK5%SjJ>;``R%vD@f(V2&R9Pr#_=YdQBaoK>w9g(F54^S-$CDtOUF5WhZi6gm`<ktcV{*L?CFFB)bM`5pHJhGE4ZZoWN^JEqn2XGP{*a
+jR#p!dfKg?<C9k-69ey_4~i~V*|drG;S#`byM`EN7-=HmJ`<}gtX0h;T!ijpVr`ZzlujFlH<c|;Aui)>gCj;$=djmn|5tJ@#vtYNk?gIF}-3FdcQC+GR^fDvrZ;WoLE*>UZussH_vat+1iPObQ15oAHnfAjD|2(
JKeKj0}bv$vZ+m|&Vr)lZYFbDDQMQbk5T8%hNzr_B@Vyk<eUO!4R~%+RMUQ|GF?@%3t>O~7XHG5>{KsqSV87vrE)m!py3-AcmOVbAQ^~o%L}7MJr`jPE<-<WJ92z7q;TC!kyqpL_ULOofYSHLBZ`D|F9ASL!9<6j
e>%Ks@B8FCe>AM}W`MnP{RqJRSq?xup-eBsQwXJK5@vs+2iytZ5QF-!81-tmJjV-N8z-t80K@8`QeoRQ`ioGXFAG;Hd^oYgI^{sh+{18!Z>p+`uAv2<IW?`swfyO`?cN}?gNmWd0-_Sv^ZU&1Ks$1FK%92z27jl)
&erng75>e=SLZW-*v8GP2JSR1j$Qgml^*TVvM@1%PQ_<2zLX#oXNUB#8tTE}YZ(g-<SM`d4KE8EuT=G0Cx~2@Ce)OI7R6)dR9N+9QVhG1FbBbr{DPWUN(YEPOpiEXMD-{fNZcQ=#cR04kKt+Zo^ReFa}3lSAx0RY
M9reySVK~IkxBUpET~k_5Gj@u-wi%POFZ^HZ;`BM;X(G7kX#1!Kl36Rk?uWaJ-%XW?5~V1=?jU#`7fr)(VLBXF&qC<ZjSSg&}sl9?l~CE9SiKCG{xd_uyllgq*1SKR$o-RJ$4V}i$`{}DM7P8O^?r^o$Ue_1sqhX
#482eBLf=svw_f>EVSZ-Pcpps)!7$>zImun=yM@4eUun1xJepQfM|`fr1x?Iry|9lsP%Y_PZMiBW|L#8SOg|*kh7V^5W5TgHuy(u#Oh}!LlI^y5b6TWJ9^_DB2Yih{DrEB=R{Q1+HHmx@5adM;z1}8{M*PNm|dhT
u}3-QWkmJt<Hn%!3@@lje?=z=Zo*)~0s@VnQL{@TH@d-zA$felu{>mAhlt|cJE+*Iyc}rh*Lq8>0Cmp~kzD(o8_=fc;4ECt1I9+Kw}T;4azQ$7P=~nZpIsNTqiX;Pj%ps+(RMJf&GWjWAOLAk*_L47_%q%si!eg|
{IEuzdJavwlgnZeE35Do%UTbV4Zt38aUTB6rt1#7d4aki0)e`AqBZdg?jqX^>Al~v6LVT!MlC}|yTq=f@okSE18)6yTO33(mD1)FI^3oNl=pZkucrY9;k|;Af#M{{$^{6XdK)Q80JMwPb$<Qn;0!1=mO~WSu9&Ii
Klb^RSav`_;1CQ!LYcStIyc_a0tPfmzI=>QYfg$U7)S;<!)8tZND#avYb=22wqy06HwEWoEYWV0=J3q!uS6r=M9A%eU??0a6Dg+&&v4UDvK?<~dYPu#Ade3f5cbRC$hNpZ-^j{so8jXmNT`JWQkBHN_E`jfSl$;^
#-a602;|&Y+u+2#;swtc9Q}h9>Mjn~1SGOj9y^`qceM@?qqwR<d$Rkd+Y`pvypR%<D^veS7!-Eve}z*n(5F>qwG@sZv;yr1YuhpM^WlbDUP46G?&DpwI`w?mRxqt}ExW2}5vK}t2?kdp=CiQU%Ww&~Hwe2^RCZQe
)*o??JF>~uO6b-%!qRFL>ay_q0wTSM4`fr0hDPnt#PjwRvMA=TB)^d5>2BANJ`d{5S!33ckrR_No5)De_YN*Tr5`<SEw)=FgOWLSFY=s2A<;YA4t*sXZw*uo8qTm+W*wRu1HuB>_2}oQ|IZ5ijT2_2tY(953t4D3
z_@7VEILD?5E3vCTf_y?C6hR6gn+Yq2+S3~!)SP?{rjMik|Onb-2E`%Sxa(519OI^o8p8tNoz#-%&2qGP~|3w=>9S%?H={BLPuU?zh-+>tm#JKr$_*E>pJ3BekL55MV*vwsQr{fnVnKD%G-JBVZLz)Yh)Y@Y`Wc1
nADXcGG1DAsC6{~J%j!Qs%iBJ_6KnbOpuJiGI?j5I2s_#8VjS2kWO={Wqzlxd#Wd63cz#<n+Qtpr6!&g<4Ke$|0kpUnG`(+A(ZGeb}jB<(*eqp15X6o=B}-Ch{*lfpUw98Q2NfaRpOgL4cQ>{1h_+^^^-`rpoN;b
x_5DAJx8s-TGYvqe;*y}ywz{zWu8kp+kQ)LP(v+}rHCOyM565c)c;M1Vj|@9xFgfk>siAmQD9L;-$?eX9(&Iwqs{=^WZBSNshfwym9**}^GuKr;_A@5N#0^=Q)2RSsJ^Gk5iRL81jRc<fqKZX6l5Fzgw0U8OA5GK
LQbRc7kZaul|KzVoEgrEwO)S;n*XZw+Qo<c@1Oi%+Izkm-X^MxX&%cP9)$`1Dvxk|8@=`nKYmY12}NmK#(}m5)Ei>&`0yd<o4lX@wr~#cmRr{@{x?NeZ0%xy?FQPP`RM^|_c@Yj5cK8>5i00SZKB1qM{aPJq2M%$
TOHwhVk0!Izw;Y9%^y2qsygezf}YH?(doMLoF{`)r<Za^4oA~jZ48S*RXs-lyA!KZ4_#xf36nrTWD)?k>NPPuNV3ea17Mh;uQ@<pxZTEhw;+K;Bm9!RZrd8&WEPir1^eJsc<B~TkXBJpp#ZR~66&9bi2=j<X+G$1
@zG3zu0&O2$z(4p4H~N=)K`@_AoB{``>whQlCfJ9i7L7}z%ksTI=$mOPOCU~pU&KvZN*2ig-s8B{7GP@#(uWE$b@~5#qC1ciS@zS&(V4qAmnd1#TSVBU<wzb{Yl2$!)yel=_$>d>hsEo8X`}PUG6u|wuS@5pAVCf
Lpp7qcFU?}?qwSQZ@o47kNY#5+Vkouyx?)Plu5z65KJk+pO$%>_90vr$yQ;}Z$UA%vdQyK;8sZ;(B3do{@6=(fw!YV87K6`%R8EEWnP$34f46xhE7+1s%s8df=7NEzoOkt>ej47jh`~vqYipM-L!mkP%uSj9u97y
b6+KhZsw(AGH8d%NV+H3=li!!<t}`vaJYxc8j6dava{2_tEW*@Pqm`qHO=!%@!10S4F^6v1j`)ETY7}!FEU7-wWrMrkxqb8Ps7+vmO+8Cq09l@=1e2v#reZ20N^?(-r=AO|4WsXr5q}X)NpCeNU|AfTm>xm7`($J
9IZD_rhl<KF^naLE#+HXE@J=12-E9pX%H9v)E+=fXJY}JO-hhBDFhf!uLWYxN&Bqho9S$7pw0qB5eTNA!XqN}ZNouu^1xR|KH=B2Tj3Qh41XWdUDMi52FUBKro`xVka(4*>epn$U-@w}1krTgyv`p;caCeAtv*7D
_KRZ?;cAd4`1`5D&yPZl&+~u5cFP1rkc_>hz!HoYl6#q(wvpM$PWUlL4iTZ7!NUFy7#6KSxM+k3RB!44(QS;MZdmI5b)YcyP3T6^CxkbL?>JJV&2w$)FhA9J6)iQ&?!hO!-0K^~!2|U4{uz*m`M*RI7;SQ5%yDAT
IZVN^?HZ4)!52Hb+SFpmh`5!nF2ra&3jd*k@!BT2hD6K3uHqkc9^mB?mQIvxh?E0w#87?Q6|sad$`s}1Umq@mIc2a3{1nCRsXd<lpQyKG{7ThJ9I2?}Rw;xs18OLFTnko`fopgf`)0DS(m0T$eKy=$0NtyE!}B$F
yOq$MIahtYv{z&}+$dyv^TW~9y|Fs5gNVANqkw<C$bjfwHj3btxvuh}8Rsq=#3S3wYD!r912PHdF7Fu+RrCs4dA_&FJYieyCcz=`g3=xUmY4h;>W(+OIvAYkCq`iguz3>%E`zX>OQ$PaC$qur;o9~R1L5N~a7uv|
$=FYBDMA(ollNa>iT*)f<bB1H??Xh~k)RSdwH*EkAQ#&p;QtKKtsZ&Ls%7vSPt))sF}T!*QzEYx9mO@FGeH4IkDLqT3u3&ih9<^ZCD@Sj-Q96m@e&;%ZQcmsF#?;*MesFP3-u?US0mS?Q8dUw<nc&YM6$L1_N+BA
wo(0#%2vbieeA=OuQ(OhuNyJ-PG+tk3V93RZ<=A&zxu0TlvghsjECznz&2fNfo4m!5&Vq5)mhpg-i)PRu7P5r^M(?xzqvkAOYvkkN<L86a3G1f-{jO}TU361*5;k{`I2v2tf2r1JOo82Jf}Ti%^%}}8eVlQQMcB{
Ca$Th$NU~91UinFBw>S+yu9<_--}CXhE}BQnb(NqBqlU-1kfZ=e@mM|aToXwR!;v4B@v39xDh*UFY+BrKIwk_?P)?oE?2zK@$KdRo2PihbAlfk5I+0~j9r-Ua9Gzx&>+9TRq%*$cpM5w>e9mNV^cw>u%8k9={(*r
mQ7wWq{8gng_7VmWlCXldkg4Ri5*n958y`%wT?L@D#4Cr{a9JKw4$P*$Q8tt*#&OnV58di73P>GMGMU(vPO4MIf#wPT^WdH7oI$pbjJT)bhL`wDmlI7$lFD)jm{dM@JN#YeJ*w<Ng~GKpM(g5M5mURMqBZ1b}OpS
ARbt~cwJ@#nHf^SW%f`(Gh1sgNp<9U_#TwZ0133<R2aD=JkU=^`X0M|Y|fW&b?_#kML=r$Gk0K#(3N1<ghp7oApx#C+dM6_w~PL`2Nvmg5$h!#B0go|itnp0Lm@C*LfL}X2Y(<#ct!c~omfrsY6QDh7~pM%VZ;2%
J?j!+Zp56ewY#y#??tTKdcXlS0pG91SGw&{g}C$z50KOFWWcBu+*e|BfPLJDsiFkDUkq;wFP|A?BE8?iWlc0Rj<1;FDLRqH@n*ABvVKxe<TnyBN_AyD?v?sdRJbn2wE`jV6DxnCKl}W{(!<X;V7nki3s)cNA+mQk
27Cf5n)$zp<kmsVvxD72kQ<a@2hBsA%|a_ir?Zk@G#o2xn8w3U5_zRKpmk}t{O&-s6$Pvf0H|1P6&qcgHm4=#ytz*@Md1&;eb<U>*ZAjl%UhGvS64RlrH;Hx%)8AxU>5jRO-3VPy2}qAN63sr@8S8FrYsz#zjAwn
;*yEEn!nL9&Qi}!;y3!H?|Q=xPd?sraN!nTsL#FVZP3M~LI0e!i+t6X*(NnOuz*=Y)#YM>Ti6I_;jE%xxT#F%Kd#=`t1OPgrGh%1VeMqg!Qd@z$Kzud2pAhf%?n2v@JSi|_FU!QdrDkmokul^@S;mdk0`v1VGx-~
)S0KIqpA&29CJ%s^#(dC2V}X!ejU)yV7<oiqK)*i7c}byvksc7IsW{0t7wJ8u>2v~NFM4#K?<+#CF;Q0hbc#iI~V-;)N(DWA4i)66iscZ<LEB_QG%+Y`6IcWKzh6Hc_GH1-ZPhNWRKDdcL(*fsa9Ryzi7R)ioh2>
ZWi4v-aw-ljG;)l#=!PW7mMaIvGk?Sg&Y3w5?Ly%${MQT%4nI!MAW>l5(O<))~u(CTF<_V7hCyv7(sopwZVv*Sa_X#LpRN5%(xJnBIaJgO9TXxeU_zPoNq8xc#%z8-PfdgPCwv1`h{M?Q{DPq0-5|xtbe2DRe_2^
TtkX4cL(D^^yo3~-U3Rm>kfE^`X^b*8-aq!R=2@Kuj*m8-jg#`nTWqwig97+D(p{89-)SU__YszrzyLb&TOHWnM2d+GE*7&)di~{89gm_ISyvM1?${s4Cike1@h2hj}6JdwIiGsKkGcXWPifRP|Y5Qgm?yU_&_U4
xb|s<;M`!5FL!($?AB~qchCS!CW`H<-7RQ<U{wM4zy_0#2bE`C7x6Rs<v$#esS8S941BM!3H!saHF{@RgwF$&Sa)!WVB@W>sP9b`qhdXYFQXq}_8h7crEv`gnuAFmRSi2q`V;X{jxISyo7In@1&S6^_L>ix?gJA<
aEC{G+aq~W!j}n$ut77LmckUjvV^vz6*G9t0SL|-%A1Qf6yFE6C=1)m(XK&xsb39{D9vp<-o%Cu6C+N1yO)Zr&&}hNM?Y2;Vx~e>-D~`BY<6h?&{v?eB5=ep5yO#J&X(oI0hCRaKH_MbHnkp`6W2L|gzynj$hJ4g
Wd9J&eXV_+clO@n!`M!g!D4MRKXx~ge<TH4fMtD6I1`pO+%MIU%-vB}^+wgYHhd3b&cmNBFr7FutmFu}6jl)1fOUsAJS{pyQlQ=|kue%FZQ7pw6@X#OIs;N*w39GM4|k2%=1(grq_2)DVI+t=50p4e<SSMq4#l9t
%~1yVWPdwMaJ`l)#(1DG;68+bGp<9q;|#T<b%|VZ5#Oe%a<OJPK9TVl@Xm)*ZvlrnO$7|1MFS~Q!Sd4kswB1@*2NM~DDIy_OMDptENxD5K&kQfR6`V!EhrIHVSr9`1*kURskOaJU|lwahaGHt1E$<M(@_gM^ePNM
^L6%w>g+q+k{JCM#08avIzxfJJnKbYA0Nw!Ej`c6`#}MhHj^L@@=F68+h1_AT5$34a#6Mgrij70#_3SF<)I<o`K8ol2!rcRC^Lj*M0uDnmGt>tEg-#2YHioXI*EeN6Rxj6f>xH9+Y^k*zJCZ8(rKe@fQ61ol#@x;
sSnlbbLUnSoiF!5Z}o8{CS$UgwxFyR_?i%_rm^9YY#II|h~)4q;CL8H*^#H2Uv({-QOzhN%d34NI|9I3){NHy-@ebDLL6ZUZT!VOO05Y3GP0<b<^M2=IoN^OJnm{6UCfw>u;|_#c-Rm$D_A6@+CR6#!gGzY8@cue
DzW;Hh9{ATY%D-qxXuqsiL_0HY&1Q{!j&3cYO&1UxYRosrV%u4m#&HwsG#?)OYh5ej$gv}&VV;QcL(}fxUgsM5H=JUQclLBzr^|#gx)wKqSt81e~d;YaB{Z-dcRV|?SB(!*hNMQax+~J81%~Ekp>agepPt6!vFiW
?@E$1{%0$g{RZ8-`+(OXSDF!_B%m<-tFo4;-IAj?7vND>fCf@RgFnwpamO>)mXtDn;%)urKOZg-ddJYSslNz2AhRg@l7|V}M3k%vAMBz)tVKLUExN1xDM3z)^4yw}h|%hHu4wM0gzAcUi+dZ07BqVg1Ktm54+lUu
VTA;C1c6|PKU%8$b0m=|USFp;Wm@}uUAszt_>3V(5&{n7L3a!7X4;h;!c(<Dm1Kq1w95@KbU(e3e;zet<<#0-J<*rss`5;gGXZ33+kZyHz6xA_*dgcZz2O6R0q67zlZQV`nd3#|VUd6jK5Y3Fy5A5s>kVV`4a(XG
Qhb!=Q9T=W21yvNWKLzNG89twsgpUdA&@Q}`wRGrJmo1<>?T2R!l=}MSM+5QT1HRuG#<gfSTrW_Xf9YUYsU|6@SvvEo%5hx$W+%q1SlX;UZ{eDnyQ|=n@m3h?q^$@&=;%}4Bpu+kJ1gh>NlOP84S&Cw2!T%E(rp0
A#=I{FSLv(fK23pIe21wFCf5=xl4m?PoJ+x7=%i=<JeEuFQX(-O)jf8!N>-iP>(HlmY)|Y`Ttc5KVi{^tdpW!@Y3m$7{A54o9}{=qX`hYx)|Q|bV}gu&9ysE+PdJEJ<fwH>0T=L;<@d*y_gXjVUie#lN>0whdj8D
3-s^+K9tC%pe}qspijYzuMh@*^{o#;Lx3ZKU(+~0&Vlm@ZbhM<s+g_XdIy=Y<*ZwBnmCJ;dVIAW>P~5rRsgTWxv!&<*_Nf6l$O{YWC%`u`(Fi*V`Pu57vgeQpV>HIuwB%38h0-<yVL&-_4obJ7r?jDeb6y7VEI|U
w%Y0`@$0jqvB}qTy!cqb0fQ4JWtf#OSB$gWZM3&wDrnN+&#x}UG7Bi7X7D<Ac0C&o5$@pbvZ8@C@J;4ZS+sr#-y@rg{>=PqAW|dgy&6MLWY9mSd^%J-X3u4<lqZyAUNqn(UVy~88_B;I2>~MZU;3w3_LgYyTAy2T
1jJstMRBC8qU(U)|1d)Z4CaO{b`<SRG5n`~?SPDZet}Rs-JK#&RQOE|KPmq(JaG$%#r$tt?GYbNt&gQ>+Np}fW|79)-KI2jo!*$mQOsJ|u!>rCRY&=3#2QQ5ffyQ{Aijt6ZM?3GjL|UE4bY4TJZdlNqov18dd@HB
(luR_fl9LN4SYg=fU~B#IGAn8g&ErrD@Ocv`oqd9A={@0(9cCkb%5Tf2_OU$H}4wR{E&jqsPF6A;eWluCFtxjO1nZ_<6%(Qm}0*zb^5Z-Bfk~Do`zU$xNNA7IvoxNSV58e%L3hPsV?CbbO0CIK%?&C(vK9-r7>H}
^f@r#9vTB33kSWiWMaf$?)+fy&w+WI;B11)KI1+KP1_@6b-TKS>w~lZ{1*wzh~-QlB|u&Yeovd(({v?&NL4~_Kxi=ktVjifn04_8=kXC#-tNIenvFGN$+ba!owf)3+<g#*f#7Rp_pbbb0(ugFr_qrZS_FTehbNN=
SR2D3wu6E*;~T)--&Mhl3)#8lgYBbCJ(|q@LWKGi?)*{A8<H?;0imyR?A>hLXSj!?4QK!R$(G+0dsekMC=@5B1S{nbz0glJhF8%(L{Ypii^VQuvO?X%48-LGc)7Y4Cq{M{d-r!R1fY9d%3xpC1czax@G-M4m_raP
IJJCiqBl1&4~TP13FJ8MAGTh`u)g+DT5jJi?ulF|FrW^Q5ddptj88v}vJa&VCLV~x51)>2r8ca_z%EV~av)h4V%Q>h-BomfYImzIhMKnh0<PkW#uk`J>NEfxF|@sfm}mDnv%%ABUj`X61YG$`6}_G`V+;yZK|u%R
2Wp!Vg`{0s&;EN<Z`im-XzuGjlTLL9a#(_ix}<*`xDCO<SbD~EFq{5#3vEBu#|0(6%Vnc)gIn0|pMoAyRe%<yQ^EHt=_q3_5|~-mE#D3>P0|m&Z>RLSp5?d>F8bjK4Hxp6q6uj^S#ppt;j|dgK4Eag%hF+DvbdO^
jkUZ{H4k=!3I{bXX|59U@8juD<`-lEVyK?Nfbzw<SQI?*7o3Z56;(-AG^Cf&ktndvwb;zs9XGvg?u|!tYjQ(l7~|kwh@Rzt0lQ%%6mWGQtd?1C+ByG68MI>xUhn+ioe}&`Q&yX=YVtybe=Gcm`}0i@f3EJ?G2eOw
l{83oL%AhBe$vtyLp}igEr^w(@*|1$>?GE_VwqFxO15b6lI5o<vX*SY91n_)WND7r=W`q8RQ3RoYrn9!wO$RM(y=u>74P={z{&=7SwH|BOvCw8X#7B)39g4Jb_opr1%UcnOmAdFbz2b6ckkRMICHE&AI0CXMjCO=
y7)eQ?x5H->@_F5ec;wRJhipa_dz)FPxf4;Ru6BDD=30}v(?kSD6RJ{oJ&G+VM7EJP{U>`RsIVS?{IXCd5-Z%<s*7mVUcJNX$8NsV?!>pr$^?!BISzy?FjY&mS2&{prP#RF;Jj6N*vH7tP5gJwbg<03qs6=rauLJ
+7~IBais6*bx_4tm?I@B4q(C`&9~)fr#Sk%{l8-58UZ_FgxuP;o@ex1$<+<T-}ih>MTJMYVRjHcP^~>w>;(T^K2FRgBNvgsr55?Njn#6B(Q(uToIu>yt#dJ)_~(aimnB|y$f-_H#`{}1_ATq~&Sj4f=?aLQ7fdyI
x(ac1M!LPvS?G@JOIt1%rEarcsMD_TRd<ZniOEW-H<7v<OV`0Yoy6hK3j#?sWD7~!KQb_PARR+M=B!=l;);Mu@pd7_p!LWI*XC+lkKPnr5xg9=J~F)O>bSIV1{@9?Z*F|HbmGD9@riimwP@g#5t-;^4AJOB<nlX)
Q!efdAm-8IMu_~2$R?>BM_-m|CqSfvU-cLIb5D{?O&rjmSg!HiQ`L>;BTFNlmQ&9sPuyB|38Z*qhGJ_CD8s^0`Y)VZM#k_y{OLrrkH!#;i{$Yfd@z>>5Iw*K)LVuJ@|x>xvP=7p6@Qi2AZFOOZjLNw5A;-f{*rUq
Qz~Oeg7GI2jxC#S6bz!ti!C-3Lr^|zCR@NV#SK;G!@4hq_Gl(NQ-v~UH3>UtjyVa2jqSEMt<hbM{mGK!Re`xeAk`J&MgW^_G?~K&khvIyk1uh6VJw}v8;5qcZEMW0aBRRM7HP?V#(CG9qq931lPWIpppz5m)u9)R
vpx9r+$6v;H7G~E>%%Be3anDysh6>+K6RlDV~d-_KxC>ad2e2zM)&!bmu5%7dgr4Rteoz;bM7wWm;GF&g$~a?LPv(sBXvK39_9sFBq)lK)F<`h+bJ;gQ+CDllKIrLGHJD0o1>`!3SK(^B)2>C1bX^i$w<rxd+)q3
3styK{9Ym_<60^~ep^R2Qoll~h}{?4p%7sqG_EdF<4g7455Ab*aOgN-a3fG6(;T=DvmCf`1qWY9u7{nP<<Z>B620p~bi7-)evtVt$7!TJbm(J@mLC=~zQTO+cfneq!3{<qs<Ny<f1j?u{boF2wR3V#cpPifn~g(r
k4_NQCq9@UN6?m-9_(c6Kjk#k%q<+@MKPIE^Ds5S_L{lQE=Hu65vh7-*`@F|#6_ZOYOWi4G=}xxj3B5o=XGW@3bl~qkyBhcSw;TQ0XU~o;#Ht#9(s<YT74qoC-KNmzc89#7@G}i%w5=8Ip16OxLD@PdMLPZk}i^R
^wbq9yKZo={WYTE&4S1n-zrkrL?s}ZOFG*}_CLlmTxZW+Pml9c5ge9L*rRaJza3Qf_0v!-BfMa=SOp9K981&&iNAG>Lsgbx06cync4$(iI#8HRJi-gPCfj7RC{M%MOmw3B9u?(DA*8zFQzOs5I4R{!;HXe{=%a11
cXApKIdH~OVvZCquqPni@m(|#ZX1|HFEg}^%#AW$74Q{2GrH|h>L<<m&{*PXM|VOpl3+msq@L%F-j^O>DNA{e)UOe&0{J|X2t7?HrTttMAZOVg8@wUPlb4%RmLcJwd3P!!K$mAk0F9nQ)S>6hh6Lb-#qjcT4Ue@u
|1&px?d7@Qv-|}-N(yhkHLuj{;%9w=2S`1r?U}Q97$LE7lp$A3&e#Lx>7}a@%}ln97<~fL9zL>L!4!t9L#~*Bb}vWsqYZ<qa@L_;S7JPFMJyyhUtY-0zP^hgSjmT;2<CT}*)L^lrc|X4q=`rT&ga#Yu!H3sO7zBe
Q&d*RN`9Q#Xn6_<>V4$;PN@nxcPHvOb};l(+i>&abk=QEooXFcMtu#2r+JA;ASR8|V<1=!mHYjQ^f3;=C`w~e?CtQxP+`maa_lvgV^-b92RXPFL{@l}%>^;j9dbf8G?*fxGTC*Sw-s&>R2D6$&1e!>)T8#p*$ME$
f!H7tI^}2gQ8p>F#*B!nU?<h1bw5eK%7%vd;jNsOr^njMPUg^rD;*<Ir>sUwuoh#r#9d7T+^h&~gD-%4x|GYaH|Bu7v55MkdadLZBui<i&C#1aoy;o!HIqC?7t#TT=Eo~DtkQts`LRA}5K4eK#!>BRBSmLauZx<0
(@>(o0&jrlWOej)|F}xkKPK1lkj}jcxtE}sl9CW%E9W(T(|Lu}N{^G9MvE(9x1yg5?hj(k4(9W>WX)>nG6vORuD+HQy*1d)hLVCG71;mD)mKwu{=Lul$od>wFG4QSph;BTsn{rsjYIV+qBJAITovV!A(BiAaG8zj
au>1R*}T5d9)U!0QP^1oJxMlZH+P%i!;koEQIa#Y!szU>GjY+lr^1exL!aeqp{OtQd2VP4fQQ+Y|H+IynIw38zfd)SZqMVYyHD1TPe2ku+7u=o9|`J_brGv>Wb33HoO<unKFCJ)CoHRqH$PWCFzDAyk78LiP@J?P
gn5(4&Y&VF7E|Habz%@Lo^y6U@%3_EDks6DSwv7sCC%7r7n{#O4gIDnIl7DdC=vL^AXMjOV)(bV0ibL3VCwl{S9Hr>=hcH8fWmCRvFlh)0UG^Sfck~4d6PRl0!fbUKS%OETD0in#uoG)<e@nzg}oKMIL;%7S@gSf
`X4F(0`TfF1(SJSOg0Z}gOZ)^zKZvR1fzA?C$Ru2f{aJpRGqn~HmmY!uF=+?V89xRQgq>51W&6N40%m82L6y9ZZu+nc>4!$Wn>XY=;LnR{^l>8Z4qpuD}z681M)Fva2r>HF>nZk5LsP%WZ>39-SYr7Yo{7;W1mW-
?Kj5&RjQhK<%6Tc5roQDGwE`1p42q~kkEvdQ}8b2hbx{iX7RBOSF?zhPQNHAFvv{=tQ$HgnU<FdfEiM#m{ll>fd+2NCVgMdj{e_UtNq{{msHtLVN%t^O?EcOm}=^Metd9xN+0<Lz{eh3+Js4n={H(ZfFWa4eX|6P
%vOgi;TcGcu16^?^QR^tqugn)UTH3+Xn&<Wr7D>roxh6%!uUrgZ?p=9U4j;6;1~1LKs3-dyOWfrU}yVup)s^DVibnItfrT~!(N3X>!u>Cvr>r9f;uPY7){2XI7wAB>~;c(#*Nr!T)Q+?07T#qyPFg>lq)%g@$Gmq
*$o$VTl8Hod3_D+;;)BAZdD?m*lQuqJJ{MK5DaMLX|}V{KY5NQ>q}<HlnpOY5>}HbF0fT%v>=$NY4fQOm{nz=ToRU^Y%_h_9~oi&ZT$Y#JT}kD(!UdXhwXokxjBR$dAZs|kI6)_m@ruqxuNYoz&)a!z5A=!Q&rk@
`4V~r?9;Gur=^B0EXvOI+BAz%gzKEGRSD1;MwKI6D8P|h3U*$-%$PwS$Vz^VqkUGPQCXy9Om;Qp*>~r-dISOq4>m;g6rdwxnnLz-G7p9OHwin|Z(2bf2*X8+k!M)*BDEnDI!U+%(Co`F?R43(bq@#sK%)T-V#s($
k*b{OLb!LSD_o7wH%OS>I~9))IPk_A2RLD)p7_my1l<OwduIb%oX1SA)b*UtG1YQclw4X&uKH<K*`96px|3ChKA>%H@2GhIV}Q~U98d*^5}4Q1FBbKKI-p)elwJVbM<k!A2|JDG&{l0B$^1m|n+bzPi@qzNA~N>8
7r^6l{k0(M(h&lv0ipo+Rte7?_Gk{q5MKMl&c-ggd5Bk}lJA_Ov>faKdES9hY}tz+fvJ;Y!dgROW#V!^r_8gC?7GWaFkcD<b9kQ-TZ>&2>s!|rc?gtsU4kn*;w-78)c+#U^}H1#ldJ*<<Qe-aXcY5k0*6dS$dBa4
<y8*@x7S5bvWpSwI=k-Z8Yf|+Z}WBnu91!GEhb2SHV&^?)Y83$Eq<3+pZs)RUEK8_PHkPvOdaqqN`lw=kzO6iv1BfFxMaYBlfN@(b|M0uW|!6lgkp#p##2Q5DQN+(@W7}HFEq^Xk7pb0Rxa0@T<1c40DV+0c6-m1
d(dA$BaJxv^Oobt<9Gr8R#|A;*FhA+tM9FMuFYdk5$27SP4EI16ub-8$qH!vRhVWu;!1|#_-E~(U(Xykkz^||kw42bk-RJna6?d^L9W4VGxV+tTzz14>BPJG&r;QB@twkLm@C2?`Kd!CA8p)?>yFyY;ld^nGr3$|
|0t%O%VE0E1OrvLTeNJN2EGX-QVjZd8{&cJO4QVkRJF1jpGTFUWtpsOM~}b9D*!$-q<vQxx84N&{s~ERRXufdo~{^{ISAB^Hmdm8{<v+6-6VDm^9+=)!?i?gtkl`pxQ2h2a#o#zWT>FJuaeX-3|SU!;kpfb>MHV8
Cq|Dfi5sNz@%>e=4SXP6QH;ob58D`Z0!sasAM41Ru1?+O+7(diWTOWpLp7lgJ!sP+jcm}W^i&FON?;6o>a15M(aJGUzVPOiUMGI4_+ElCB0s-)!}LtSw1YFck|Q)C;2k|pyUu|>L8D|RpXfERAvEBX5F7OI^gE_s
bKP&iZ7wd$r60TU(*fe*-l;gd=wKW_zAjX@@eGWoje0NobyfQ%X$h1K3gAq8YiGjb2FDWCp*H@h62!qy5Apr|H6E#!fb7GQpx_$FX&B|u2$x>1`5@5A2!$9yd`T>Wyw1(|1qb$rN{Kp#mxv6m6$yl%__kC=30?t0
bDVQ`ME9J6w-LPCX_DKwepj4?@^6ukzCIjKO+7MmW+POZ8o8aujp!^_%M4m8OP7{{E^;$cY7P0Q9&HB8wx%?*cHxm?;g}1cx}5^=nA@9_PnnOJV5ozPvsjOu7-RDxLsLMyd5h&YmdX+wg`hiaF=gJ_jql$;M9=Z*
d0W;PpIJZM`S+F>VcU+?E!~X;06$wR(zedkRL=PCrE?iY@G!2FLEAQ0f|otqFB=~=v!UX0$^J{pW0XKLq;Z^3n+P0v#Vrx_m*|Z{x77?5&TCOc={?V(IW9bPr%K$gW$$#&`<MP$*p!R+3X{y1-vQ;#tkt1YE}PVc
fmpuD4o0<tbC^}+xA8t&0o{A0tlhDysr$VBOHG5$FA~&Db+oVa-(+;c5m7iY#rWx`Og9rZYj3P_U=iurVBl2wxb$Hl%bl)rtj1QwPlK%$e?-Gm$)jhV>5d&Y@)>eaj!NDI|FHP(awncsZM`f!eghXHSf|rCrLEkm
oG!z5=V`x#YbqKNMWH{E(~`Td;U)6w;kI;LUXORZAzZTwu4<#uF3HwnjVO_fZ&%xg?AI>wPi~|dg^RQ>Y<`c&K6U@PPvd;ME!9nSh(LHi<u{a;Va;)dmt!`~*Ie4PQ4=K8jl4XklT%|}>hfzf(tYb&`1M4K!C=`r
kg`EchbFP~_NCSeBJ1_E1=%~Te8XseBbJ#(DPCqFR&Cg)&d-Qg1m@&1)Ne9?#2)fkYMDk4zBBEuJ1;>1`$(2_S%Zl^3{A6;y?`1Qf+}W=#|*Q?w)`x^5+L!?0o(M^^i&TzrqBi4Qp=jAyUHr1&D^sWiBRdv3}&Rt
PFfo!m-pLCIW(!QgthKXUC~|<p~quVGY>r%znjsdO2<_BO$iwJOhLBIhwbRN#s?wI778FgBdu&wS1QnrsW6e$<YZC4_zOpRigc0I+u5<Da=HeSE2C@%Qd6^T=<Sh<yzwx`vgCn0fw$1Vu`u4TxBX}mHG4@lNKj?8
w+>KW7WO%EMW=)X6az?5hG;IqT|p3t)2ZP&u6qo~mHdt`CA6WN$dhuuP_aCME^fbbV1X>Wx`4)fK9g`P0GdI@goyMDd0F(E)Cu$0q`I5TPR3l=rUGMol5b0DCUZDnxQmWRLk`bAt6c2mzKDb<_k^Y{ek0n<;4S{w
|BSo<63PYzIKY5;2PSZ0HBr!__*h>%REeONq)}BHtQ0+{bp2@q4>Z3sTgTt@FxRIc2W!{W#Zx#;To=<@g;{CrJ-F)>FGBHD<S9Wk5If!aMM65++`WB@GGBkE5L%K_&yI__RX{H$$c1kHReNeCfXT{L@RXEOY<&SW
I%F_q>6`Jmd3S1z5JBBgnWGsy*al58T}{CZufhsb3Vz}>qm#f_j<Wiy-of?}WxFjCXmpODRQxc_r~eRnz&w?&oH?;zP}_sAqMcg5gyJ2QXeQ5&-2rwJa-;IG35r5^W%y_Lcq~G1onhz3P~9RLmv(BbB}^dZ8ovex
c^$?}5U6{G(--YYO=q1VQ&;f(4AvC;<uDvV8;_EkJI7a{j<25H^OvU4)t?To#(@G_5JAvGEw-1=Gf<(wN%>OeUEeXz7Eb{>Z$b|tOdI6^M9kow8bIJFeP4>MkJ4*aJ#16ac&KJ%3PhHIBQsiR?&BhI6@`XWW-rJ-
&&X;G?6CYP4Iod$jkaXE)+c)=WF2$i&Uy1s6WJ_R{{PB|VZ0(C<tNGx6P>V|pYaeoO^8Vh&40iIp@DM?;33RH!%pSXNy)x$A-L-#3PQxgfa~GD9zzlN&{~z3T#&I!&9v##1Y+QI*B#zu-G^nzn%VX(?&Ss>ANZ#B
8C0zMwI%%rnDl~I+KYn|#TTM*QVU<AIp<ho;b$aDU7*)>a`0}s@~dZiX%l<zu(`#15fPmKo-|32iA(Q#H#tP<eBZODZIr$#KkW!di`n940)^Ea=Q<!dXVRs7nJCYjzE2*&l^t=?lBKFEhs{Q5(=>5nxK%As0m;T{
^q{g2HMW!W?FN^mBO2IG23_dDQnfkm$gi_-sgGpWz@mOaIm&NCP)TmNk)_+IyaXoLj+T-wAe646?BgWCPr^(WQE4*}VAY1Lf-H)e1|qX1-LNbkc*B`UXSFw@owhEHBNb8PdkahV&3+ARhQ9Pmrdw`}XeJhr)QJxm
ngJhO%vMp?mB)-4t*zb(G}w&#j1ows`+=bpej`&1nZCHqk#7&|7K7R7A=U^MNQQm{ecE}js^MeAE!d`#H1sY;6cjpBVhat<!iwYbheRnlT)f!|RB#o7td6nOtwwExJi9x#ILFv;Br*B8oM^{9&fZplA4!esk(@89
d~f7c;SP4$_ukxaiEH8aQDZ`&>J_-YL$`pfP>vZ6U2G?Q<SClRF56mJRNViE<(rin%;%JE33ef0i27Qt$mq>Mw70_*#(3Q5FLE_?moVVx3V+)+XYng~<MEaCNsr?Vx|{(tO`V;}o@$Xl>1On4w}Gm;`hQ>#uT6<v
4<tD2Q+Q;NY|K-6pRsy5_e(12x%oyQm@klCOcZ#<*@?=5A)-9yZlI&Nh!qen{sg7x!wmuT+7%`C<|ymx97VPqI>>KM{FWd=9-~$a@@?-~Op>TELe(dycO(|~>9co?F+(YTD%9JAy25{PWVH=~Yb})95;@Y*qC02w
Cr_J(t^jn=Z57#6l=APcbcS*sDc{gmy62+1b_MS4)UiX5cF`3gN2QBN>>ypxH-ndm76_-)RcVnee(_vowTpGbycs#M3zmE`9L%U=LFTY8;~yc!05qrk8EsYXBe1Y~_dBgXlIx9SVZ>q^JE?UTn(1NP6sB6HL&Quc
D%Dm(Gr%Nm7_*8}Ig$jranr|dl_tESn5t&(d5UsRrL1~aQ|CUWenMt|y3#ft1JVI{*D6TRrw1G-AKR`j=U%vfurPB^l-`XV8L|T@-t#BU#r%{5&D%B_9oX||e^?kaoV18sW~bY)ng%_bO^**#5&aY-tgs()lL0~4
ze9@}ua5T=sf80ru)F<Liw<mW4U#k0Bg}$qqbJ<-MKU11-2ty9*7ZQ$*XyonlzH;CMZ^%;Z4XO7Y@Kev;&#2sCsJ0S#z{+8!D)4hpZxGa<1dUq*^aklAqYy8^+AWOb7b^cP;!WO@!?k<uA)KXV5;Be^@p;sAQ{JD
Pp3|Jw4U0kepSS@L87lDQ<lu8i<*qgCHhJeQqB^C1i8`6&-9esEi12f^#RDCQFwn=>BM1sliru@G3nakPCqc$x-BVm0`!eZuy*6gap<fZF8;yP5q@zt-T}+^pWv14L=&qBybtt+QB}ivzu1Bf+=u(K)2}+uEx3n3
>eU>Zh#GB)=$ld;T_jzHIGEAi&b}0owWo&4cKeGA@~N@dQaiNn_BrFA)<(P0bzn&Mue9hzIpEFk=M_Wm&(af|!x+jgf!zhS+iX5h#NGSF;2NWnxtACq!<SOX*hBU*Kdc?$9FKD5*&6`JxrdqfrzBcCgPY+M9qj=8
BJ)$~Mdz(Sz5Q^W=y^XOGab{INC*WXsMG*S|9w~u^rGPI33|g60d$Qw^<_%Hmua-d`#@ObxCpm>UZTZ!&e_dRJd%1&(Q(xYM?uNzj)+?n4!bNF)26jIsV|v9nU0^gg3=^0s9}R$zuKnTd+<-cWtcYfEUnfUEW-uD
ew(}!--vuU3S>{P+HB1|8Rsb^D%sUA>1W$~n8}RG;NXAj((fXo!E(y;`JNL(as8KHVF*4x5$8sb8%n+!KlhhihG2jxqdXy@VNX5YefkH{6Jxw2spM?|fb$=Yd?tcWvY`mT;3_DXO%2XjJ6)~W*v=;UF5tv`B=GPv
XxLKoxSIgV2_I=>@o_4FOyN&_d#=Xfe+6H0vX62-Mhu5HI0z1dk_7_x|0wt#oM@?>*qm#15@c=4gd|u<b=ez?#b#=BWqUko@7pi`Q0<mVhI#^VSn>B|o6=|&M&v~)Ic47rWzBe1=$&En!Mo&3G-#~J3q3-`N4N5{
u)N=Jv&r{MTE##of5+mU(j9|&!5EIf{`u9LZ6d(Fw5ToK>_8<15k+a@mg+o+K!FhF#`<FD{KE%!9WU?*&{X@V1t_|Fym2Whr_aWlk}j=+aQ)MaJu#D(Iz(o@q0xb=G+Rsew1qc${Cy?2hYLHTY}tb(Y*gP760IO4
`+<b0!%c<J9aKsbE=)eb8__bw`LJ8=^0ChSU$!whTp;@hXpR!i^Hl7{tp{a>MO0k0CV2Z`kf$0XO9Y*Y^<K)R9?Pa%+k`{7>OH`+=~uPYCRt)(w{Dk6J8tXs?5<6oQ$->0hrfS&PC%{7)RV8}{-chf{}0l}-R(tu
UP3_$3!z8vJG-WO-5DdTRU6>y5Jd4cAvXk;NehVvB>ZKci%2Kdn-YcQbK(7u9i8LYTXN(Q`|z9!r<r7&rEEkJ2;uBL{~48?jxw0GMClSKpf-@&pcTDswkpXlTO|UMnwXfgqPhEml@DN;9vWpp&sh*vkXG?EM7ELR
O0C%j!=qpTnO6J8m<;Dx))JCE#{CpTJ;#%`ze%+oF6tQruPjH!6cMI=xMf9$^LDKl_9kO#<5k^_f4BypQq|WTpx0e1)b!971`}&;Fo%Ba7&G7E*sv5_Q$3SO7niob!Uhv91us=9Zt^2C=5g;UrL`lF)AcP_=2rTq
6QDrdQ|Y)q|NGsKC8UEdvHuvc_cQ2Yzw&ue&-C8#%Ztjmn(YEh-IoUE8N{sd2Ra$U_X!%i=C*-I`SsWc!jtJtzge$XCDgh@3J&K<$+)dd#M7iAJJg$h^j=`rBYFx2;)&G~JkqO$sPj^RBs*Xt+S?g9;$<NAtld*$
7J<vG+7W2C2}gOx;hcwb$+nE1!=FHKI{&Fmp%T?Q`TT)c)$`e&)*nH)a1DX^rTE*7`BX%msu`yN1ok*KP6`1$hw{u+SR3HvoRx_;6at-Z?+R*~9K|zl2ECJjMO;`<Aj+q2D^jL>Ev2XwYemJVq=rU$rjgY=UUT|=
5aoyR8Gi*=I)2zLWViZ|^}SH1Ng1Ac?fg!8eLD5U41R$cybhY>yS^WeCX6RqTQZ))lt}?}jJ;7h_$=2V=pS^dM%LghZKgCW$ldm=zz4J4)Mw<xg~+2uxt9w*YrVbuRpE2e_W6LaOgk)TSNa4=TZaz}!4>(iHo7i7
5F>F2#ovr-|IXcUZ?R{Xn^BE!qCJhp;iRB!CfdoLc9~mG^N;r_FI4Hg+;Xm<G29eJo)FoB4TxO?E5?5f%|mrPV$hO;uoVqHo``%ws+F>LWg8`M)QB{crf|82tP<UL*#wxai15YlTq*BLE7A@la=8ZCcS9Ih_%tw-
W-Ha{ZQiD}r}gyBYjW3PS4pA;mVw66e}{~D=;b8LkNR3kg)32(%O8Oe!FB*3<9&K=lp-sY-)2HU%B?=8K)_Li-f3;uay%wQ0yijx$sfkU&0>8+V{hSZL(BlcuQ|9C`I{*=UU#|e{Y^d-<*H?;GA!N0SyxFWWu#5!
1bFk#gaDc`g@EA6f$HG+e}OOYl6pg{&`q2IB2>GcsFvn@{G)@oQeW3sVKG#wxkLnL0cHLHVs>w?K8x%H=6!?vIp?Xetv~dR8hIEQ3bW;fBZ}O4(2a~Z(k~hf(58pLdt}Ljzwh%@2LZ*WAQ!wIvKEOHo}VsRwjq}S
R5dMk%25274}3-`T1nx)sZQzSh|Mr5YRH`k%{0kXbZ5@GT+@+OYjzPyl-7V~QXt`8nu`50w5MI`TxqP}JEjl7ugV~RiyiFY>v_?f_o=WPzK!`4Ts9WqYc>Ty6euQ%cl+~9xsXdHB^5qQtuRP=>zoP+ajP$t%&L*B
XdI?*kuDQ?fqlNlBTKvXgw_&2u);kcr89<vEDG`Il~pgw0>{}k_fc-rbu;r^ww>JqimYuU&a?F{x}<UHsXoqt?25l=n`8kd$t^ho|LwAC@ZB-oWAfJ==f#-I0sYP>dq`OpJyj8bOc^@j5JaZK#K-u({IIX&6J<DG
oeXadd^-67zAN4PZy0M^V=UF)*#J|DiY2s~iDN2B>uO|HPDI@c8J8`G1Tu4#b91B~w^y^?IG@F*GyzQr+ji>gjQhW@;>DJX$P5)>b9F0bb$3o@s1voAI0|ctk6<^9%{|R#s-|qpmK)8NI#(7Q2Sk<KP#TmB!jsQ_
7>37w4x#OZ_A#jCb01Yr6&pmjGUg_?e7|k<lJRtT-+;IN6BUN7Zr!}?pa{D84(#vzJZ_270C2P&SVwxgHF$xSle9UjdA_xoNl^j-&9cYSrWbX>oUJpp1e^tUBb0d!c)d#e;^ISmBetaz8}QcU%?R3*H<7U=20SvY
M!UF>g-iYg{>}bXw*UCc&+PFqQ`drH)qz!Nmup*djXu6_TJhnkb6bc1OoUl|aqah=+m8Um;x+7;D`E~tiMTOP89EU&hU;_?_~yB4Z=YM?9+<hY7uiePnU-JIMnln7u;LrtM*<CTpv#zilqpkogHcuF&!it#V#?=(
d-q`XEB~~ggOK4*y&xeX7^D$C2r=My2FHQn{F1-c5Syk&$(k;(_7CV3{-us+pKF5@9?fL84l^6tN!@E))BFE9s(Apd6G)J9^i3{EV}iDWCMT5&w7%$`GS&)Ygr#i7Q3BSYJWT-kkEJwPbL<3)HDGnC!M$MK|3+n6
y>acL9*VY$?@O>LP@y-rAHRze#eepnZH8sq$}y^E8ct0LZGt#ZBWpk$Re4e+kWz5hp4o#Ah8vSMrPe_$=6vp81){;#Pp`XpWq7N|oKh3ra473gK(`@rg1Wrg4`O%N!MX~X(eI{pZn|(ale|J$^QtCr!>satV*wlN
x$3-K^8$=3<d|Cjwj#fT&tj(mqF5F3Q{xSNJ%*XQR!uOhd4T6Z3e_ckT-EM}BtY<R$qpg%lpPhs1@d;8g^u&r*$zpx8$qkun0IiIj@#5?5OJP2W;(zKvyrlIl}Wo9x_yCN0uHTD;%#)&AurH;eeJqKB<L84HZKJV
OqY7o@D!?O5KIwcQlDddUY-v8akY^|K4d#@gDu;>tzPg>S$5JZDiFVwfH0_PZV%fh7uszPXRwgRd0Tiqx>xeeR2)@&Tbmx16gX&hXZ=VaE9T_!=)*Lczt!h9#e{xktv=EQo&_(0$F$@AtSQ?>kGt~MZ#{sJJNkTi
??j@?O=_P!rP3^d(gSrzFB#Q=RJp6T8v^h55-mOVqn3}+J^^SMc^H-08hLAo36q~+%q@5wh`{UK^Bd;wz~NIi$6xg&HraGwwo!BR&~v5=dFSGtfrYh>hI(&{rO+IFlh*SVAHyxn{Z-bA%bCD<)}Jfa!;_|YU@rA+
U!{Y}?vc~yMbIsPMJX$ac9U^`Xi{DpZ0qxaqDo)m*F#*nQ641&C!F-zu|5GXHuSbUguEkSGc?k0>qVsFrlup4pkQGVSr<n3cXlk$4hkWLI!tNMa5F-YFT>7imoW$L`D7xVERfz|boalJMfU982zw#~WOuv_OIZ|&
`0nYJY5P>d<<d!8^&K}5NoF8EkyZ^GY6`Tr78kmYhdNr*WC8@V0^FP+r-eQXx1BMZNv?YEtAeHa#$)EZ{3IcPDYva`eL2HAV5O3P&~1P^C!xVjHwi!Xnf^~LcI`bBu}RZ}K(rLRg~{KRBQ84jTFH$iZ8YSCr!7lI
E)!iH7WbEd0W54Yr|Pxc5S^MK)70OGNm&Qcj8Uf<!-P5Si^v1_(lS*$snqyYlY9mY)ruEb8ZhlR!4r!i^n*fi_Q(O%?cnB3huCzNwf+(UJ|ahox;GGQ6gZDPaxm{Q6c7w~%%66`P~Y7#KpVdYhRPE_6Rsnc&MMu|
P2)-#aa@1KnApO|Q6pwmJZ4Fdt25W+yS?6opjt>XS1Pe#_uv@oP2i$n(U9tZo|44+7T;Zqa~OdPP2Z0-!U};4cjOAIl$#=}r!yeSu@@JtA$3HyDHPI(VYNo`w!7Z1B-4vu(~Q*xt4}fJ>P0vUAi{(QT_q@j3@vdN
kZ4Q7I!D&1aI&tWK+`K@Td8f?&g(svtpApTTbmQ1m3f*hw*m9x$y(b>(gL#;5ml_i<mpuw1>Yi=QD2&7)oFtGsYS{t=PY<qZZP!TAk|#kds^n-)8q=N>dIP&!nBBb-6pkrV1yqOl}icM@q<($WTIn_BnJB_Stxwp
s2=Yc?X^!p8d(`|8X#^rQzL2EW(lsS<M0p!0hjm&3j8VQK@Qa~c{hSVq}%&&DEG3Z<*kZx1>0fM&F+uw)?*5+SIqfuK^)jg-*@}i!xb1dKQMP7^b-OUHWuEZtIe2-V{2}=sxKf9{o_ZJDCz9#ih|00c9qqLjkSfO
oG{~*wg?Wdrr8inwK4yz)?{Qu`f@sAyheIjui1h;<>$)38b*Xr_jFH|Ir>np$FTmLat6qlTU_wn0sshc-(J;W0jHq=hHkOliR$@GX^JHZF}-=33e+TOztq(S4WX?!lWrr22Mu|DN3xXy0^CTOa5B@NXg23$rW?C$
&m&W?RJunHk<>8`G|kzzxA`B|_+a3x4Jsrg*0PC<z^}Hf%RG!*U4>49Lq@e?1edvFP+y!*<(NZ99GJY$l%UIC(z<ORS~&N7l~HX5L*dD&<jy!xC}UKJN!}XwK6ca;8K>_Bd&m&g#PZ9OC_X`lqo7|B?%Nd@{J@oI
U(nU{u6LPpTv=*RvxM&2u~C89OK<?8Ve)Q25PS6AStc!eyngKg1yqln1^rAc5vJio(lk&r0YvL#{}6?69~vxK6?N24iQ>D5z8`M<usE{zVn80}KM^gKkIHo00#k9<!Wy>)P+v2)`SHL%oM^E$N{xnh;<0`}++JgT
IKCrp8<);#o$a@@2PG6}WVx|aW%l(BH=H&MmD(xlQajL-c3kk|ETUQaZB;Y+;%refjA(?QarlWNo6cmr*|36AeDAtGhE87d$`_9Mg7fRZPW6SV<VTU2;pMMJTkR^NLGVfbgjm^WoSc}1KD~mGB}VE7_&~Mv8MnGN
dx5KdLgd<m_I<gQpbTYfxmyb;OOPAN{xquN^&ak;`Lll@c?wy;8-=WO=>1Jgko6G684!b*t&22y++z-{PafVCcaSsAzF^7QXe@Mz#fA1V4nsul)hEVPXOUvJ2Ki8z`pt_gh+aCSOnnxmjCEi@m`n)0!C=eA%9{HR
(|Xl0crT<=<%RO^R?pCinl8?$5N_54;#G(w3^q=Lx>kMK0&X~UTvo@If!P%#kqM+`QNsWeNYaOco%M*0yDXa4b0E-iQ0DCI&;TW#(EK9gYg1DgWi~vK-8sslGw}JqiUBKMzW++ga`7iFAA>{)!`Cf}#T^t;%TqE(
d<GDZ_M&FDOqwT!&(fC!f8CM+r%FRF3XD=wo|iO+85C!j&}vk1L!-(eu=b@m`;y<KJwQpguou%_Ffnve9{*&?Nq}iFgr_Die<Vi*#*o>WDZYmk8S3@@EBoa4?^f?wsSPpC;0_Inyaztl2ftj-It12vZ+3#32F5+J
8AO<R7D#2lzBP`JdgSXNHKO-zIlrDF_?Bpfo-M=So4s@>fRRz#c_n8p{KY|BeD&Xqdu68Fyui*NNlf}{L<jz0jqZ>9k;9YZI$#l!kU>v;7w*xc%xpx42E}-pO1!yP7EpS+8&_9om7svYj^-$9k@l?)7X+FHLGc?w
g9EQ|q$f2Ez!!9m+ZKg8Ft_bD76+P%+}mN>8!7s!wF_zwns?-G1pg<aOtoZREb#mbV_IX9Yu9?xv<gx_apDBasu7pe*gYVR*IUqDm>%e$oj&VYwRGL{vs0u&I$xY!9V-QPPvN?K*Gw|Q2wPdVRf$I9blpQ4TbEO&
0D?eC7cqE|L^WpV@8bv)_8I|JR3sm_?lY$2P`J1nGqUO4v=(G*_`PQTkXb_s6g+zb1dcYG&JyT7WE5&Gv?=WQ!_b<Acrb>OVZUJM#Q^0b`YkaRg$HaCr{aZQWXq&8SQbU7ISaYXp)L#P3&~#OMLC{*t0miovec-t
DKQJ_zHLrl%?W=AuFvNHwrLx{C<PDGY!2U4j|1jduQRAiqAP?<l)XccajcEa0E)Lbor(uAW^JX4Pbgbkt!Tg56X9vB&AHW?ycR^<PF_ltIAB&aVA3Zy@`Pe6VMVWV!*C93^<NnrV-uqUw>e8>G%9rqlQgS4B#+IR
^}>sM3f9<LDgD|vs~X$zslT3?1GsS|{DL7dh6rbqe5HPeQ8PLlQii(8TSV?B;z{HUm<kK<DZ-9=o|yAYnD6?UG14sgKZces$}r}bglnmS0xBy-(zq#KZme+SPk<A=l7@hXn*iE--rV&@6hF4Xwi7b|$@?)gH;ZkF
cK?D7LpZw+L!YR%dpdbjw<yUO|FCePv1;juM#~EnNayV#EqBY<KsMC~HP8$CCdZ@N<DD2b1GqC5V(wyX&jmPkmp_vqapHz$g;-0eK>On^X1nhV9<(bL4yN^+M2^pTSWRwt9m~AB9BP@QH9<Cjg9-MR4K;L*YE}#?
x#_(GRC74VfGB?e2$8IEpy1xb5aEPG{IdQnl5oFviPdvdVZlfCFJd<z+xyy{Vz{ljALTPPttAt`JHO5VpZtDMW-!q?QW<N|$NjrQ{0N5&iDCE;CqSd=W&=lXf*S+6WWfRv{)@%hw{utXL`37bHPo$^1iz<~-sXX4
c;c!SYl?hB0r&vX0z=zoS}#Fu3Kwo?snoxtNh!>tkclh~>)9F4c;e58b;lUA4h-)HLJOgmeh!%V8Vy<YACN?4?KubB{FmJ&x8kl@>~&qh1)X)(rJKRd?V(c1Q~n0lFSW}u;}3FBu(^8e(~hoGVz4;e?kel&l<q23
A%Kce*cqn;iv$fKD$}l+RMbyGbj{TbG7ZsmT{CI0r|01DF5><o+hyNli~pnb8nUQz36CXquQp-sw##qS<TASv`ncyn@rrXmh4f}RYy$>_YU>>D-h*ol2Z@K6`T+%~McMD!4P)dP|M;y`HGu#YrBV7pulIepa;pA&
m~W@SF5Iz@4^Za{N{hdAW8edSFED4R^|GmeFFT~PyjxuS;fmL8l!iPGQALj8SKN)V$<3wA&}&+ol=ihg(1N!|+yleUo_9FCO~=Ffe>lK_>LeQfBQpRvc&Iyq;gJkYjVbd{8;4Ibg&}Bs@tC6jjd`x}n}qg<(u%Jd
F+@!&1b6m2t%^O^bpE}xv?peRX+Qb=z;JyBHn`WdEh^vV{+TGTN6_F3r$~1SA?hX~AA4Qd_4M%n)&b-dGUJr<lf<`@f*4Yc>Mp|J>W(AqCEP5`V3d@BD=RTnGb*<D7;yjw7^6$5W+9_$KNP>3*%y`_HDK-ESIVNd
K%75q)jkob3F}@z+Iy@khwm?)Ax$<7Y{<Y$SZ$G{VCv?gH~Ef+GfB6S`P2AFkF93r$G1`Bxg&MH90?hR^u+44!B-)+yD^u|yBa}Vo`4;_7mH9v9pSpZ-TBgVUb?;W%IHK~MNWDtsZMuAz?vS!@*Mo6OH1~>Eq7G*
RtluUy$cF>%D6wpz$BuwiN&Vk6d+!%g(bH%<~JEtes!vFeqn-%1<Y{IGwUSH=-yLv`m`aHO`S>Om$hYjb}0q{^SXy-wSnU&DKz%+;hr!W5e0z|6O$OWxt%6%W9RIX1D~bJG72ch6=kJJWI{~Ai|2yM+ZU4mIC|IU
txw3TfaJF72rBOtKlEH5AG}Z{{l${kH*`)LwWxyUPX^cEz$_5a&+0BsxA7fKTU!f*54iS_NQameYix~yD7ik&BIVD!zSyYL&CSr)H;MrB(_IL|x!%%cb6Utnljb%jtPLGhQh7HIIxH4WKRmcM#Chy58<ecm^#+nQ
X>^Ft%Umx%JC())qei~WDg>F@^6#7UJ6e*A*|JyhtKTU99p<YD#D3qrfOD6}$s!_O9LOK!?Iu<3K8yE+?>S=+08?i_Wn@XdiB4ti`d@(pV860<Y@{cR7R_f;LSlzk#~n3yhxHhQ=l)IOW}M7yR20E*Zb{RbsXt^Q
7(_wpr1#OOvB~;NAWpkCJ!sYGi8n(axW{xw3#^YNEW~ue!19iLMUauW{h^g)4XE2Fd{LqwLx4JmkSX45{N5!E#Y>p~S*-S!<pyG?#)X$4#X5b!{dD1#8H~XRGlMrsK$M0!J+oXO+<%DMcm-~TZ9!fdq&U8OHaKem
pu`iiR<><S?iviZjs<}*^1qYE8ug5EVif_FjW{eQt+LC1={we_4J1NQj+7ZlM<=GVbn4i>&B6!Ys5RWy4i4Dcy-OOt&Tn>Vae_CtLVe1c(0JQLz*lc8YmP+sn>4387g1rio`nx&&G*pgJ+XoS3(7Mh;8`*bXk?Cg
0W4WOwgIgnfe{YC2`!>%HM)e?kP_!^T0i{81(UIiomj^}<-vCxoJJ9(_d0_hZpS28a_D&E2%)c2i7MhL)oq*}iC3-)$hC4l7zn5U1t`CW{SVDZG1C*DPECiU*3ZgXEyA*t-hBfX(7PMfAd{zp)IZ?oHF!@HJ(0lY
jBlNMvXqhm<?RW(YhG)!w0X?2^l7ffj08sSytPl@u{tv>I(x-)50(9Z0Ya-M?ibkM^6R;<cz^Rw!hRSp+idkrV6=?kZ$QYka99nrM9Frhn<|>Z8vOo3MP4UFMHraujJdJ(w0ol98w6KOa1owPg8XDV&>^digeRO-
FhqkH<jYm)4-k$;eTxH~j*uxuvU4?%oN=GxGf}K&s!dIp6fpDa`kdz`PSRn~;J%*rdgl&b#OtNqNw`OJ$=k?50`xpwn~<6nKKp|Z{kb==YS^j~ikmjAOfp{ToDi&2-IIE~aoAO(CP)=Ll%zE=$l*CF;qM#LW*~nl
`EAb6i-#Bfu$3eSy=?ar(co-h8PgL&)pJDnd?x~%aU0XSxn)Hr)L?wROTQ<-5hbPY6T=tSUm<(uh!q@Kj749JvYDB(EpNZ473u1xOCV>c+w2_CuoHik1`Kdi64wmv<QvR|!woNQ7iI^C0P#bm=RBTY9Tr)CsGQR7
6sVIX7PCd<fR5mx4M9hw-e&B=idWpQq(XqGg^abX>JwltYL*vg&inA?QJ{vkn&q^ZyyAEh6{7++G-T8@0L?RK*T+lvyrz2;0Up%hO-Ljjc|x*JbPz@zqo{|}Vzf;+MucQ=yYbsYFMV=}%=j%TXp?BbF3qbB2H?}?
G)T3ohTNBRD~#G;EnsolBSo|yej4pau@~K<IZ3Y3-E2WwpYy(;Wg9vg94(_lw2ZFldJWHcnJrc&^#yqV#|-M(UeRM+R2I7Ea>JhR5Wvc8*-NRUMO%C*XQxF1O#t|G)|~2kpg9D?aniu>&<O;Xd(5nhJL)Bz(>dF<
V#L?MGM(yRv`|t>IQCq}>?t*ZSQ<qAU!F0?ca#^(Pp5!`AYuJXj7lT@L~Y09eN++8^U}64_nK$?c%952)v&KnnwECn?z|&x%;JKOM`vLO(_LB;k-yuHd~KA_JG|@MOzrS%NjE?4qL4G#d*ml`RHY1UU_-s(5z!Z#
jMtu!F7|lz+1LyY{}(IB9I<m_{Ft(&A5!EuVTu3@nY5T>B(m|Tn{XM&gIP6H!1kB3DFR&jwCB}^n}|J#*?n^6^12Pk)U)IfAYx(FuE}=(V)Z?;alY}B)wz@*cR%3g9_EwV0I0x&7gLg)4A>s3ei+S-k&cM026iWO
@k9BMhNxhZN3;lqfU!jz?w=T4h{-0nF5@<#3^3UY&fUqan<j!CFYr1Fsqlw-0<VJzStb|D@|Xcpv<;23_FBgvv8*x$5p|m*1)E&#isXBQsZ6pz)M!gBTPZmUo&o_#%TuqP-FmFKvv#s=q*pC!pL5G}I{5kdI=sG6
iIz{G-{$Q1BMQ02{g#y$y8c!w)g|3aEI3WBl>liOl=T`>uL;+xQSd8r=QiyhCzak)W%A|+sM%q*5)lYy2Yp=$;-)o>aEuYSt7b@0iy=jQRv3{aF=|&YLlIkg*~$ZF19!-Em6Q=<k=kuA@7!M9%)`?4_|R|xV}aor
(FHsIv$#Kge3|;c|8PxWrf4U+bx=n(pfCS^@tr(mZce_Z3RM~5OXfMpj-Z{K*s-Assa(vuGV73YUo*48kiDT>tGsfwTL>>t&kN|_OpQvA5#i=`1LT1KbJ`GDQ&MW{wE^hlr*{^vMXfXboE$-nB>ZH3HxiFR{TWo^
#&nd-kAZc7Pei14EYCAFDls>G6b>gL!u9P+LZYpLcN`_9!3q)68ZNLIrj+Xw!;fop?N*L7M;l*0W$P=(9c~DWfiji&7GCda$sbtTa15aH!_ubsf9ZLA>S;om<GHNRvOj=Oh0kXDB7YK)<cndNT@SPTq&&+u$;?|V
gp-BxNB>>a>8Wc$?<=ku&d(C-#i|W8g)Y^Wi~eMG*4|MtYu5KE-9H_CaJhz|1GT|CU{9DI_x+JVIPO&iQ7AX&O+-{ebiMl_VWs~KxPy6)tvB3D(IF<oN{CAoe{)LBux=yQ+7wPE#|1T*YUG2i1=DVL*x_J&N;A1u
GGDm*58{Vs=o+H}w5A(vEFQ_9;6SxfLn3N2c}GOPWkVd{Q#&IK+06srxz?W(H<wS{6k*B#mnKXk@}3@;Z_%Vr@QI3bG;kHxtNKYP62J8udy~z;QOypWt!^d;|Mw^#lvdXWB{Co%;0C3#s!=m>oW)t(hwLLk5zAG=
w#7Wh>)#LP48ceY#INZ&k&+9@xG*d;$_$z3V*FL;sc2L4S3ogKn<DPZSaYb3UPDE9jh=Ch64tz`Hq|L%`gmY>5UUeKi}rw30SLcb-^t%EbE`h!&f<SWsnR3}ge`;3q;?a*vy~zO7H$8>v3%cKzLDBpKh|#ddd5dm
=%jcrVcWWrG8a#)<TQOcXdSfQ;BHDu(|H9W<a~Yc$3^mR)f<L}&oeLlY+M`!R#HYJ62b}2yXyv_BcdapNpVgn;IHT)2uMjs8cxan_smFslX}5#lEUum&;5=0GWz(OWvJy^t8j#r5y>m*@y{<%g?dd@mA`-Wh%nca
4v3q5=`*}6#xOxJ4309*7c`LK+$#t5f6MnorlSU!2dUl98B@eUcthG^=#=_3*JcZ}aOJooJz>VWEK^;5O-wcKFPneiRdg#Ew>e+p4nanNfGlqGvA4TOVR1QeV)W;L=<Wl>8HKqdwqdsKb;<0-85{BwA~nMH7q2M+
#w!BZJb95=86$3^^r7<|{<%xiH_8GXyXdQ>LMEd?-Y6m*izA@pj<4VuLJM*}pO5Z8knc;dZ7Jz6#n@;LLaXq4(B~;=eTo9v?G6=(Khez${+-Y53bj?hp6wjV&Ed{yghS5jW6>i(Vnzv1W1gI>Pk;}8%Kn!!S>B@f
Mn1!5J8K;I?6`Cj^7q20n}tJUmh<Tf7owv^RA|w)`PSXrk5ipx??B#OgS6o+(!U+y12b-Jhp`!DPwaqeNOxmEb=70E=P>wkNsI}9w<7V#;Q4Yb-<4j*8ww)^febw%W1>}X1$d5iV%HiDq$%{Fip)Ox+G8dqR`qXW
<a<Le(wZemkC29x^L##z9NK%sD-=`CHIuJ}EYUfTbV8e<)=+qgWiElsJ!ZRGQC&GO?+JN8OyBRhU_hFpvP@1C-<aN^BlBG|U{YP*&faB=P|aW}hVe=bB5OuVK^<K|ZmTKoX&%|3oqUd5q6|k;`u?RC9oSE;;Qt*~
9goU-JxXcWoiZ6?I+qA#?OIf68~3&48{yu@a8(#<`O)>$QYG<SZlQPPHP|f6g=ZRwW$K@B!*%aVf`vSD!MtvusXeC0e4^1n(Dgu4-Xk)W6NLJp;vTbl8p<)>n6d&E62HKBfKUcr9MgFO?L<eNJ8+0#o;Nq;{M*Go
geJp!n|ouF+v)J%Q;#slowY;S=1|ugSyC)7y&@YMv;-n4u<PSL(Q{4)81N7`v!_FY$v_W~C|`V$`!W*pCWmV~32Y&hexxg0AvJGW2%#0xF-;8_&hlQ)WinLlASOGfjsRHI8|!s*>J2?1&jO6*Z58$@l3IP5sV_rF
=*>ksaIQFNNw36wzh`hqu3lBr1}R^bf^D^YLE`W>(*#gbj}OT&h|*5M61Dnx<loS78N81K2VNpK+_V|PoR4&5(ud^M3<}$kaECB+F|a1kJqBY*j-vLO5F86%I|RMsWfT2q-Px?!#`&dn!B_~&D2Pa**h9LbD-7V1
Az8h)+!78Mrkg5-m!c_>NUQ8gbGdDlx@&GFkuxW55f>I}F-jG)!$s|bWJ<lmfOIsXLUnR3_!yFwjQ+T%11KR(MQMTMeb<k21d*jI=&jm4ow)lEH^$`d!@X6ou#{TBaQL_0LtVR%+FWUluC!@LWv$iap?rxN$^~-_
d;P03k3|y6br<DoKi^w{NM{q8)NTT`dc4{;opUvgn_>|oMDl!Aqx7EP7Jj?ST8?_8F0C@oxXyj<no3qh?5q+rM6bZ$kaS2nY<=50k@H_Os&5QTw;!cIis2C@B~>7JoxJ+b!ZdKJ9LLxTtr)l@@P-vo)--umz3~QV
KPVtkCnI|OKolAYx#W6qcbM??UvzzvfPq#N3}#S7L;Vbk>%O0|!x~q<UL{Lk<mUgzpSO@I$R;01pp8*59?CR2$zFo7Sq%&{qNEjB2J<IRteZ<QQoz1-_UmYhD-I-WKVoS{oi;$VOG(9b@suW*@99T<3^RQ0Ir74s
ScFeVSmaf}`lND)oRomJ;WI;t1b!=c*&Dh_QrQ74_IDQjSoV?RQKVzqngC7KybJ<%|F$ShCVRZ{2OZ|B>KhSFse_BP$#jWV#E^7-z_^qEMNrr*+#BBm&?7=`$Kp}^WN_!Z(zlwRrEl}Zl(mpKRa}hFtF)jkte6)5
(TF`y=j&Lz7OiNb0%C95{-RKvv<O&T_h$hkE#C1yHP|PoijB-<0AThk6`?&z!0^)+oq>O}+*oepp*)jCpJL+KIr$Hpjkm!7^>vZ5s5@jZ@9{5BRRF%=2Ag9OqKRR+Z3n_3Cb6E?iqI@A;}G*P1>ouLKHCe)Y!QFh
6n@l3Q&;z1j79+e8fyi^S`>{tbv3b{(UbBW$ybULZHqGY3_ZFB&3cAx?h1C?*e7FJ)?Yo1Eb6EpuZ*kKTO>5=B5|&<z@2?<JAIcXv+FG^AVXgloux}n(_WxU7Q+Gt9jRt&uE1;D*KjUASTbjmt_wbVK3#j29B0qz
W6j|aU56@KXDQncrSK7!44xLkN46+{o{DFYE#}p8Vex4Ee~sk|8zSs9-=qI`;m!p0;~kAlLt9*roj&UoBvI|=M$Y=W)Y{_DL44OsCMxxtU~MhUAnQW+r&@;|V^urltO1N}_N{SA?gzonIVl+6#_Y|0{H)C<PT-oL
c=*3!YY_Xx^e=3pj7mg{_moFZRJYw^@*<Iy1T=UKl@fi;3koL-ZtkDkAO-Kr99!9n=__y@LShHueT7!uY<hes43J_pfv=@Kf1DT5aD&i7?v~XU7|oBa(S?{3IQxBcj#l{OtIq|ibl&MxWacISt}5cBVm=w|c)JS0
V$=KmY_;0C2t{zlNu2M&o?Skr<;@XAljr)ryQLvL)tT4u=MG%<MSu#iqej|^gbge^%|@bWB-zh)SuQ{P`LlmpnEfee6HzgGrbOV2_LeF%Jy5UT$n+`gEszKivi{xGD~GNuE{0{rS;4LA@2bQ-lf?tHm*NNfnf)}w
HbIqLqTyJK=f^`Igw4>4Ph)F6{9c=2i~R%CCs7ikX{hpT6@c|rzOXq3(_ySd-?@%n|74!VAC1>j35$UO=%ZVXU5JP)H^41Gm{Qz-*CZoh0cvT_B#;SK^Y6$1z5Ww~R-CL)*7>hpaa@gM$AIJd5G)>&BDqXZMqiWt
f_jzfg_Gu|1glBzma9h995mM;iKlFKQZC2!QV_Vy5<6YQbM;vyL`x=Ufl>Ps2h@^uOp6QxGVX}4vD22aY*4|S^ylwz9{$$U2@IOdu*qha(xfx+yY0op`_&@SPp7@g|Bp86-*bQ46EN19b1hMngj2E2*Utz>RRi3y
SqFkK*qXdQsOjO}`KW?ssN@Y1qvHJ9+s$5xitPX{<8<}z6AQ@m$WG1dN$>7f2Xcy?emiq?=#Ir###kVoSuK2V4-n+02*?ujtpNBi#M$%<3WNP)S6em4drGo22+2?Ja}46g3>3O_R_G~(HB}rj`x!s2f_U<2kSzxO
7cEc=6^4xH(vaWP8=jew`zc+MhpQ~ZZxVqpqJ;3MbHeu<^sM&*vu_x7hC%Gf)2NzQZY^{E{w3apXve^lqh>TKtXCJbt~?9~iOzGu3Cm=X7CS~O(FRN3uGV5FH>ne^b;SRN(Lk$E#v3#bIALA$z&!8$0}NwdEFpKl
rAsdcu|@bf-L~VOKkp{&;kbGL&uLY2ClXNX6#CuMPWG6GxZibT%4oC^G|%E$+mLWi$m&@&+lM{pfxok8$JuPkbwT_;2Q%oRP_4va(8}lGUW4k;BLL+`U@yO%MIT!J3M!v_#Lvz8#-VB)EAsr~s6*Zh*?eVx@dH4-
WaToDJG=C+uy%-+3Sw`sU!~M1@{n&@Au2suIv|b)mPxL)36(@bx^*9L9Tr|!bNR{!L~zc9v&P4RdxSGyuODU=N#MtED($1!Qz~8#?J4PeyVM-8^?eC?Zfl)oR^dLnrST%)_XTpP^mxAw@@8T0u&8heAj%d?fpHy3
E^PQurX>Yj!TA&;P^L4E2=tq&e<;-5B3@>lE0^t4axUgg|6x61D`%BWS-(JM7|tBG`0NXL;4ja4gX5<zRUT?#mJQM5BXg~R9gPIoxVU^SCOQs)QfO2MVCFo`CPvxhgv5`=SzuB=`cv%rgh@-OD=~PHfHJqU|0IWA
#xNF7pN(;U7)~vWYy&g)%h^4WR@6lnZ^5xPa~J>f$AbdE=M#?%l<CG}4-bs<V`Pxjxv=@&&!rXhp5jwFCm`jr5q%QZnsfyhCAqqscgmK9BmEH3m$Bie81YDRhT@MpB`NMmJVKV2Q~G8Tg{yd6EX5p`mWwAP8~R0~
PNbRTE^TrGjrFbWWvWkNGP?nk$e2Z#d(Ipl3G-|@7sXr;1r2w7zhHWouQmW;3=bwOW#Wz(Cpf-&RDBHTin505lDpPtV8z7;{hDrJ|77l7*Z+F>o6v4~n!hAqF)+cxT9o>M6hsFzrWOBF0pK7_!v3z<)ih$nsr3sB
Ol!G~*-vCshHM{9M1Jr91|<?F4m&89dOx7o&2ItR9BqZ!y23)Iziw&Mr~wn0oTnN;8?f*n$)r7RbDGC4@VXFB{5uF8$suSV$Cr@<lk^2i%p(=nZl1{sZTmc1<MNRl22%cyZV&v(i*tew`?Y0r_?M+%_%T6dqU%mQ
ub0q^U|U1wNAM8ji6B9(08IBgs|9X|{8GS(Nve~C>2iljN`?xf?)<+)0bR&W$zc}AhdxSMODxnLypjL___wioqsHtr00F$#0fW;9e|%A}vBYQl0ssI200dcD
```
