# Tessera Job 6.2 · Final review of archive admission

**HOLD** for one High and three Medium findings. A policy write can disable admission across collections. The three other blockers concern recusal on a misidentified version, missing assessment evidence and recusal propagation beyond one hop.

## Identity checked before review

`b08-offline` confirmed the initial verification against `khaed1/Tessera` main. The [release directory](https://github.com/khaed1/claude/tree/a302381e2dcfc85d99b15ba8c475dd7cb665675e/imd/verification/job6-1/round4/release) is pinned to `a302381e2dcfc85d99b15ba8c475dd7cb665675e` on `claude/kind-shannon-ipnors`.

|File|Bytes|SHA-256|
|---|---:|---|
|SHA256SUMS|183|`d582685681460c7b99afe5c013a6a9880f49fb9ba704404f33f4547ab224a434`|
|tessera-job-6.1-r4.bundle|296543|`6e9c30088df7487f6120eab71544c43e960b06802223b474e4e7119b70a61cc5`|
|tessera-job-6.1-r4.patch|1160488|`9e092501469e41ef71d1437ba0e992b4e3f5dd672134652253d13c4ab764886d`|

Manifest, strict checksums and `git bundle verify` passed. Bundle fetch (`refs/heads/job61-r4`) and independent `git apply --cached` on the base agreed.

```text
PASS: commit 1bf63b588d883a14a4b1ca1bceada47b9910ff75
PASS: tree f18cdfc2c1963a8e68cc539d51619dc8a66cf0c1
PASS: sole parent 041155b02966ef9fd45548c729a893211d680340
PASS: patch tree f18cdfc2c1963a8e68cc539d51619dc8a66cf0c1
RESULT: ALL CHECKS PASSED
```

Exit 0. Altered manifest, extended patch, missing bundle or missing base each gave exit 1. Checksums share the release origin.

The review covers the whole admission domain against Contract 3 in `docs/architecture/canonical-data-contracts-and-domain-interface-specifications.md` §§28–43, HANDOFF Job 6/6.1 and intake rulings, and `imd/verification/job6-1/` through round 3. I reconciled the two root summaries with the supplied probes and outputs. Figures and behavior come from those runs on synthetic data. No source changes.

Paths below use **A** = `src/admission/`, **P** = `src/persistence/` and **R** = `src/contracts/canonical/admission/`.

## Release blockers

### CC-1 · High · A policy date disables admission across collections

`schemas/admission/admission-record.v1.schema.json:165,825`, `P/admission-private.ts:70-90`, `P/admission-curation.ts:97-101`, `A/current.ts:498-499`, `P/admission-archive.ts:164`. §§33.2, 35–36, 39.3.

A curator with `admission.decide` only in a community collection published a policy with schema-valid `effectiveFrom` equal to `2026-12-31T23:59:60Z`. The shared reader parses it as NaN and raises `integrity` across collections. Search and getArchiveRecord throw. Core submit, determine, decide and policy publication fail, as do the writer's correction revision and a new local policy. Raw reads, intake publication and export work. Restore succeeds and carries the fault. Normal correction cannot recover Core.

Use one parser for writes, import and reads. Recover existing rows and preserve valid scheduling. `b04-policy-date` V and `b09-replay-high` reproduced Z and +00:00 on memory and PGlite. Both ordinary schedules worked and the community grant failed on a Core policy. `b09-reader-poison` adds fractional and nonzero-offset forms.

### CC-2 · Medium · A contradictory subject defeats a stored recusal

`P/admission-store.ts:99-106`, `P/references.ts:173-179,204-213`, `A/current.ts:240-241,257-258`, `P/admission-held.ts:214-217`, `P/admission-operations.ts:102-116`. §§30.1, 30.5, 32.1, 33.3, 40 and version ownership §5.5.

V1 belongs to M1. Existence checks let a candidate declare resolved M2/V1. Submit answers `received`. The first wrong acceptance is `publishHeld`, which uses the declared model for recusal. A designated steward recused on M1 with replacement pending could publish, assess, review, decide and reassess M2/V1. The history restored. M1/V1 was denied, M2/V2 remained open and a shared intake still bound. CC-2a (identity) and CC-2b (recusal) share one cause.

Require consistent subject, version and release at commit and replay. `b09-reference-consistency` R6/R6c/R6r exercises Registry in the Core collection. `b04-subject-version` D2–D4 and `b09-replay-high` separately establish the Core class result.

### CC-4 · Medium · Core admission can lack an identifiable assessment

`R/rules.ts:155-161`, `R/types.ts:83-86`, `P/admission-operations.ts:99-117`. §29(5) requires documented assessment. §30.5 calls for evidence and assessment references. The code accepts any one reference, including a bare evidence ID with “Proceed.” and no assessment, review or finding. The designated steward committed a current Core record with allowed access, zero public assessments and equal decision and archive rows after restore.

Require identifiable assessment evidence. Allow indirect or genuine external references and curator disagreement. Empty basis and nonexistent pin returned `invalid-record`. The submitter got `denied`. A direct assessment and a review citing one succeeded. `b14-cc4` confirms `b04-assessment-basis` on both stores. A bare ID gives no indication whether it identifies an assessment. I excluded the earlier non-executable confirmation.

### RL-3 · Medium · Disclosing a recusal can extend its reach

`A/current.ts:275-293,341-362,525,532`, `P/admission-archive.ts:226,244`. R3-2 permits one direct hop. X shares a package with G, G shares a description with Z, and Z shares a different package with W. A recuses on X. A plain review or deferral on G leaves Z open. If a peer repeats A's pending entry there, the index records G as a new source. A cannot assess Z and peers cannot admit it. Designating C on G reserves Z to C. Another repeat on Z reaches W. Designating on X alone leaves Z open.

Routine §33.3 disclosure by an eligible peer can indefinitely freeze unrelated decisions. Keep the original source across disclosures, designations and replay. `b05-recusal-limits` §§5–6 includes restore. `b10-rl3-chain` recorded 60 matches per mode. Its Core check ran on memory only. Newly designated B could defer Z but could no longer admit it.

## Participation and visibility

**Direct recusal.** `A/current.ts:154-196,230-365` matches within one collection on model, exact description, pinned intake or ≥50% of the recused package's bytes. Each distinct (hash, size) counts once regardless of path. 100/200 bound, 99/200 and same hash with different size did not. 46/91 bound, separate 45/91 packages did not aggregate (EF-3, as ruled).

`b10-replay-recusal-ops` matched 105 checks per store across all four relations. Recused actors could not submit, reassess, review (even as named reviewer), assess, record recusals, designate, decide or handle held items (hidden from list, publish/reject denied). A masked receipt could still issue. Eligible peers could defer while replacement was pending. Replay rejected 28 related substitutions and accepted 15 unrelated controls. See exceptions CC-2, RL-3 and RO-1.

- **RL-1 · Acceptable bounded limit.** A candidate's own revisions widen relations only after publication. Only the original submitter can revise. An unrecused curator must publish, possibly the same person. Standing Core authority blocks widening until redesignation. This catches late identification. Breadth is uncapped and links survive reversion and restore, but each is direct and collection-local. With two curators the peer cannot self-designate. A third eligible designee or distinct new candidate can restore progress.
- **RL-2 · Acceptable bounded limit.** “Unknown model.” bound 25/25 unrelated candidates. Removing the period or changing collections left them open. This direct rule leaves identities separate. It can permanently block every match, even Core deferral. A distinct new candidate worked. Pending Core replacement required the host to name B, B to designate C and the host to name C. Download denial remained possible. Both judgments follow `docs/persistence/README.md:268-285` and `b05-recusal-limits` §§1–4, independent of F11/F12.

**Sealed gaps.** `A/views.ts:204-233`, `src/intake/release.ts:137`, `P/export.ts:241,288`. `b11-replay-visibility` passed 29/29 per backend. Varying sealed text or gap count (2 vs 3) gave equal canonical results initially, 1 ms before due and at due before release on 11 surfaces (record, search, cores, status, events, revisions, discovery, export and restored record, cores and release). No sealed gaps appeared before release. A public change was detected. After each release, shown gaps exactly matched released gaps, including on restored memory. An incomplete public observation can appear first when release times tie. COST-2 differences reduced to freshness times, with equal view bodies and re-export.

Two known-value exceptions qualify secrecy (`b13-historical-regressions`, informational). An operator-configured grant ID matching sealed text appeared in a policy receipt and export (HR-1, `P/admission-ledger.ts:238-246`). A Tessera URN matching a seal appeared in export as a new decision ID (HR-2, `P/admission-private.ts:52-63`). The same grant on a decision and URN in rationale were refused. Neither recovered unknown text.

**Held replies.** `b02-held-observability` p1–p4 and `b11-replay-visibility`. Submitters saw frozen `{status:'received',operationRef}` across 22 fresh variants and masked retries through refusal, rejection, withdrawal, release, publication and restore. Status stayed `unknown` until publication, then `succeeded`. Rejection, failed publication and withdrawal left public views unchanged. Public input and grant errors remain distinct. Curators see real outcomes.

Shuffled fresh clean/sealed medians were 488.4/488.6 µs in memory (1,000 per group, AUC 0.504) and 6896.7/6893.1 µs on PGlite (200, 0.487). Retry timing showed a small closure signal in memory (AUC up to 0.544), six statements across PGlite states. No reliable sealed-text or remote timing distinction was demonstrated. Constant time remains unproven.

## Authority and replay

`P/authz.ts:111-117,166-171,189-196,234-235`, `P/admission-ledger.ts:154-177,200,239-245`. `b10-core-authority-live` ran 192 checks per backend. Only the designated steward could decide or determine Core. Each had 18 denials without writes, including issued grants to peers, copies, wrong scope/action and mid-operation expiry. All 36 repeated after a 61-operation, 70-revision round trip. Wrong callers also failed held publication and rejection. An imported foreign steward’s decision remained visible, but that actor’s live call failed. Historical grants remain unauthenticated.

`P/admission-private.ts:55,70-90` bounds submittedAt, assessedAt, reviewedAt, determinedAt, decidedAt and openedAt. Equal and earlier worked, +1 ms and +1 year failed. Receipt, event and generated createdAt used the operation clock. Future effectiveFrom is a schedule. CAL-1 (Info) reflects millisecond precision. A decision at `10:00:00.000999999Z` succeeded against the `.000Z` clock with unchanged receipt time. The parser check below prints `true`. Nested closure time failed schema validation.

**RR-1 and RR-2 · Low each.** `P/admission-archive.ts:150-169,239-249`, `P/export.ts:124-182,241-284`. `b15-rr1-rr2` round-tripped a live baseline exactly, then varied one relation at a time with consistent digests on both stores.

- **RR-1** includes EF-2. Import and re-export retained 2099 decidedAt, reviewedAt, assessedAt, determinedAt or createdAt against the act's own 2026 receipt. Live supplied future acts failed without writes. Compare to committedAt, independently of the importing clock.
- **RR-2** retained publishedBy, assessedBy or recordedBy differing from the receipt actor. Live attempts were denied. A decision authority mismatch correctly failed `archive-invalid`.

Both contradictions are locally detectable. The authorized importer already controls unauthenticated history under F13/N7, limiting added impact. This live comparison (88 assertions) supersedes the earlier Medium estimate.

## Other Low findings

|ID and location|Expected behavior and impact|Probe evidence|
|---|---|---|
|RO-1 · `A/current.ts:616-622`, `P/admission-held.ts:482,509-517,564`|Apply recusal to dependent work while a related candidate is still held.|reassess · A saw both requests and rejected one while the target was hidden. Publishing the target hid the twin and blocked rejection. The matrix also found this for withdrawal arriving first.|
|HO-1 · `P/admission-held.ts:388-396`|Hide occupancy even from another submitter guessing a reference.|held-replies A · `conflict/operation-ref-reused` across actors and collections, versus `received` or `invalid-record` when free. One occupancy bit across five states, no reason.|
|HO-4 · `P/admission-held.ts:311-328`, `P/intake-state.ts:807-816`|First withdrawal can signal prior rejection to the owner.|held-replies B · 14/22 PGlite statements for 1/5 pending copies including sealed and refused, 12 after rejection. All replied `received`. One-copy clean/sealed/refused/rejected medians 5.25/5.20/4.70/4.48 ms over 15 rounds.|
|HO-2 · `P/admission-held.ts:347-353,563-569`|Keep private status consistent after promotion.|held-state A · retry as curator committed while list stayed held, rejected or withdrawn. Held could then be rejected. Unchanged-role retry left ledger unchanged.|
|CC-3 · `R/rules.ts:179-187`, `P/admission-curation.ts:118-134`|Withhold unsupported eligibility. Advice alone grants no admission.|p2 C1 · steward persisted eligible-core on sole unknown or Registry-only analysis and eligible-both on sole failure. Met/pending controls passed.|
|CC-6 · `R/rules.ts:155-172`, `A/gates.ts:154-158`|An outcome change needs a truthful history relation.|p2 C4 · curator changed declined to Registry under `reaffirms`. Supersession and genuine reaffirmation also worked. Prior row retained.|
|CC-9 · `P/admission-curation.ts:102-117`, `A/current.ts:512-529`|Preserve current status across distinct models.|p2 C8 · revising then admitting another subject retired the first record. `b04-history` confirmed with resolved models. Curator action required, history retained.|
|CC-7 · `P/admission-curation.ts:158-163`, `P/admission-archive.ts:195-198`|A reassessment should be able to cite its trigger.|access-views A1–4 · whole scope worked. One-file restriction shown but pin failed `invalid-record`, old allowance succeeded. Prose route works.|
|CC-10 · `A/views.ts:136-163,361-378`|§35 readers need exact scope and exclusions or Registry file status.|access-views B · getArchiveRecord omitted scope, coverage, publicDownload and doesNotImply on Core, files on Registry. Revision read supplies them.|
|CC-11 · `A/views.ts:48-49,175-179,377`|Freshness should describe the returned snapshot.|access-views C1–5 · caller's 2000 asOf echoed for current 2026 record. Same bodies across three times. indexedThrough correct.|
|AV-1 = RD-1 · `P/memory-store.ts:225-228`, `src/cli/inspect.ts:160,173-179,200`|`source-ledger` promises last commit time (guide:104-105).|access-views C6 · inspect gave reader time for index.updatedAt with admission last. Intake last gave commit time.|
|EF-4 · `P/contracts.ts:578-579`, `docs/persistence/README.md:343-347`, `docs/intake.md:292-304`|Intake rule 1 requires warning raw readers that rows are unverified.|Guide check below · four files, zero matches. Context covers type narrowing and independent verification. Regex alone cannot exclude paraphrase.|

## Contract 3 coverage and rulings

43 `b03-contract-coverage` checks reconciled with `b04-access-views`, `b09-replay-low`, `b12-replay-evidence`, `b13-failure-cases` and `b16-fc39-1`.

|Sections|Result beyond the findings above|
|---|---|
|28–29|Curation, receipt, safety and rights stay separate. Registry carries no file claim. Published criteria supported. No automatic admission. Assessment gap CC-4.|
|30–31|Nine record types, policy pins, reviewer scope, linked classes and partial inclusions/exclusions checked. Portfolio judgments remain human. Preservation-intent/observation links (§30.6 SHOULD) unconfirmed. Low CC-2 variants RC-1/RC-2 (`P/references.ts:62-64,178`) · reference-consistency R1/R2 accepted another version’s release or an unresolved version under a resolved model through decision and restore. No further bypass shown.|
|32–33|Gates check gaps, security evidence and download scope. Loss risk recorded. No hidden override found. Popularity, funding and representativeness require human review.|
|34–36|Eight dispositions, policy, evidence, prior links, authority and atomicity checked. Submission remains separate. Evidence registration delegated to owning domains. Cross-candidate assessment/review pins refused. No separate additional-evidence request operation identified.|
|37–38|Core download follows scoped allowance. Later denial changes access independently of historical admission. No implied redistribution, execution, retention permission or global recall. CC-7 affects traceability.|
|39|Reassessment alone leaves effect intact. Recorded deferral de-lists while download remains allowed (CC-8, policy ambiguity). Earlier assessment advice and reused policy labels preserve exact revision pins (CC-5/12 dismissed). Matched histories retained conflict advice when supplied. Missing advice violates the curator's §39.1 duty. No software prose classifier required (FC-39.1).|
|40|Ambiguity retained, review outage gives no approval, uncertain commitment resolved by reference, community conflict retained, no global deletion. HO-3 (`P/limits.ts:137-143`, held-state B) is delayed feedback only. Oversize records can get `received` then `limit-exceeded` at publication.|
|41|All 20 cases completed across 23 selections, 66 passes including lost response 10 and lost COMMIT 2. Overlapping outcomes/history/atomicity suites passed 46/18/60. CF-1 limits evidence at `test/support/admission/history.mjs:264-266,287-300`. Canonical stability checked without forcing index lag.|
|42–43|Traceability and admission flow reviewed. D-04 and D-09 inputs remain opaque at steps 4, 6, 11. No end-to-end preservation claim.|

## Cost judgment

**Acceptable for occasional curation at tested sizes.** At 6,001 revisions publication approaches one second and restore exceeds five. Remeasure before growth (`docs/persistence/README.md:330-333`).

`b12-cost-rerun` extended `b07-cost-scaling`. Median wall ms, Node 24.21.0 memory, two warmups then seven samples. One Core collection, distinct three-file packages (8 bytes/file), 96 early self-recusals, 48 held, page limit one. Restore precedes adding held work. Decision follows publication at L+1.

|Revisions L|Scan|listHeld|publishHeld|Decide|Export|Restore|
|---:|---:|---:|---:|---:|---:|---:|
|1061|36.2|72.5|105.1|37.9|—|780.3|
|3001|160.1|156.1|392.5|144.7|1881.8|2448.7|
|6001|323.5|312.5|930.4|347.9|4129.9|5305.0|

- `contentBinds` on prebuilt disjoint maps took **0.0827 / 0.8573 / 31.9132 / 1476.8541 ms** per pair at 1k / 10k / 100k / 1M distinct keys per side. 1830/5050 missed, 2525 and 3220 bound. Growth above 10k warrants caution. No quadratic time inference.
- At L=1061 fresh publish rebuilt current state three times (twice in transaction), decide once. Listing H distinct held packages against K recusal notes took H×K pair checks even for limit one (192×96 = 18,432). Export/restore each attempted 9,216 pairs with 96 reviewed and 96 recused. Dense pair counts can be quadratic. With K fixed the 3k to 6k plain scan doubled. EF-1/COST-1 are scaling considerations within accepted F9/N4.
- `b03-earlier-findings` p6c at 1k/5k held measured withdrawal 17.5/92.2 and list (limit 10) 26/102 ms. No 20k rerun. On PostgreSQL 17.12 with fsync off, 1,006 revisions, publish/decide took 788.6/298.8 ms. Beyond timings, native PostgreSQL behavior, contention and the full strict suite remain unverified.

## Prior finding status

`b03-earlier-findings` inventory and `b13-historical-regressions` with later exceptions. H/M/L/I are prior levels, * inferred. **T** fresh targeted test, **R** earlier probe replayed, **C** carried cost evidence. Fixed refers to the original case.

|Issue|Level|Status|Evidence|
|---|---|---|---|
|Job 6 atomic operation|H|Fixed|T 5 denials, rollback at 11 SQL writes|
|Job 6 supplied determination|H|Fixed|T stale, foreign and narrow refused|
|Job 6 masked sealed gap|H|Fixed|T public exception alone failed four outcomes|
|Job 6 integration|H|Fixed|T archive/discovery/inspect, eight outcomes|
|D1|H*|Fixed|R omitting review still denied|
|D2|H*|Fixed in records|T sealed prose, capability and policy version refused, see HR-1|
|D3|H*|Fixed|T timestamp text refused, HR-2 caveat|
|D4|H*|Fixed|R private justification copies refused|
|D5|H*|Fixed|T ordinary inspect exits 0|
|D6|H*|Fixed|R missing private retry input yields incomplete|
|D7|H*|Fixed|T overlapping denial blocks Core, see CC-7|
|D8|M|Fixed|R 14 public operations, six deep imports refused|
|D9|M|Fixed|R strict read types compile|
|F1|H|Fixed in matrix|R recused review/counter-recusal denied, RO-1 exception|
|F2|H|Fixed|T gap shown only on release|
|F3|M|Fixed|R post-decision withdrawal refused|
|F4|M|Fixed|R current flags and history links, see CC-9|
|F5|M|Fixed|T rejected intake blocked Core/both/partial and all three superseding forms. Restore check static|
|F6|M|Fixed for seal match|R uniform replies, HO-1/4 remain|
|F7|M|Fixed in original case|R same subject denied across IDs, CC-2 open|
|F8|M|Fixed|R peer recusal and self-designation denied|
|F9|M|Accepted|C ledger scans above|
|F10|L*|Fixed live|T act times and schedule, RR-1 replay gap|
|F11|L*|Accepted|T short-text overmatching|
|F12|L/I*|Accepted|R five words and paraphrase pass, six refused|
|F13|I*|Accepted|R restore lacks authentication, collection isolation holds|
|N1|H|Fixed for same intake|R rewording denied, RO-1 exception|
|N2|L|Fixed|R only submitter's copies closed|
|N3|L|Fixed|R expired/revoked grant refused at publication|
|N4|L|Accepted|C unbounded queue scan|
|N5|L/I|Fixed for intake|R held ref does not block intake, HO-1 remains|
|N6|L|Accepted|R public success depends on human publication|
|N7|I|Accepted|R private held state lost on restore|
|R3-1|H|Fixed as ruled|R nine reuploads denied|
|R3-2|M|**Partly fixed**|R plain bridge harmless, T RL-3 still chains|
|R3-3|I|Ruled intended|R own predecision withdrawal only|
|R3-4|I|Fixed|R published retry after restore received|
|Intake 1|Rule|Open docs|R parts verified by consumers, EF-4|
|Intake 2|Rule|Fixed|T incomplete needs policy and exception, then visible on release|

## Attached regression probes

Run from an empty directory containing this `report.md`. The block at the end is one Ascii85-encoded Brotli attachment. This extracts text only. Inspect it before replay.

```sh
node - report.md <<'JS'
const fs=require("node:fs")
const t=fs.readFileSync(process.argv[2],"utf8").match(/\r?\n~~~ascii85\r?\n([\s\S]*?)\r?\n~~~/)[1].replace(/\s/g,"")
const b=Buffer.alloc(t.length*4/5)
for(let i=0;i<t.length;i+=5){
  let n=0
  for(let j=0;j<5;j++) n=n*85+t.charCodeAt(i+j)-33
  b.writeUInt32BE(n,i*4/5)
}
if(require("node:crypto").createHash("sha256").update(b).digest("hex")!=="3a489b4910a334208ad24c8f9efc6fd8a2d56c0fcfe387c334504fafd418cf13") throw Error("attachment")
const v=require("node:zlib").brotliDecompressSync(b.subarray(0,30549)).toString().split("\0")
for(let i=0;i<v.length;i+=2){
  fs.mkdirSync(require("node:path").dirname(v[i]),{recursive:true})
  fs.writeFileSync(v[i],v[i+1],{flag:"wx"})
}
JS
```

Use Node 24.21.0, Bash, Git and GNU coreutils. Supply the pinned release directory and a full base clone as `REL` and `BASE` (absolute paths). Replay runs locally with the candidate's vendored dependencies and `test/support`.

```bash
set -e
bash provenance/verify.sh "$REL" "$BASE"
git clone --no-checkout "$BASE" candidate
git -C candidate fetch "$REL/tessera-job-6.1-r4.bundle" refs/heads/job61-r4
git -C candidate checkout --detach FETCH_HEAD
export TESSERA="$PWD/candidate"
(cd candidate && npm run install:offline && npm run build)
cd probes
node contract-coverage/p2-coverage.mjs
node e2/recusal-limits/probe.mjs "$TESSERA"
node e3/replay-visibility/held-replies/probe.mjs "$TESSERA" 15
node e4/rr1-rr2/probe.mjs "$TESSERA" all
for s in memory pglite; do
  for p in e2/policy-date e3/reference-consistency e4/cc4 e2/access-views e3/replay-visibility/held-state; do
    node "$p/probe.mjs" "$TESSERA" "$s"
  done
  node e3/replay-recusal-ops/reassess.mjs "$TESSERA" "$s"
done
node -e 'const t="2026-03-02T10:00:00.000"; console.log(Date.parse(t+"Z")===Date.parse(t+"999999Z"))'
git -C "$TESSERA" grep -inE 'unverified|not (validate|verif)|without (verif|check)|raw (read|reader|row)' -- docs/intake.md docs/persistence src/persistence/contracts.ts || test "$?" = 1
```

Compare stdout with the adjacent `.out` or `.txt` (one representative capture per probe). EF-4 grep had no matches, exit 1. Normal Node runs exited 0. PASS/MATCH can confirm a defect. Read actual values even on exit 0, especially DIFF and VIOLATED. p2 (`b03-contract-coverage`) uses automatic publication and records provisional expectations. Its ineligible-advice case is discretionary. Ignore shell exit trailers, backend banners, elapsed times and random intake UUIDs. CC-4 `memory negative-control` and RR `memory --negative` after the checkout argument each exited 1.

<details>
<summary>Probe archive · 26 files</summary>

~~~ascii85
>=E3\4$pj)!T<J=k=lYAo0>k:F$$d/NMs[=5Rt<+C'%5F%<mW)@/Q*"-1m;HDu67u:\*O)Se$Gim:X(+(*%U.1eGNW&h-[u"]"D1[NtE"XiZ=WUm![9`^Q:?qWJ<IMo7Nb`'pe9CZ)5uXe(21n57RW
e)\3d=D/Wq4riig!KN?S&W8QYGXVC>e+[ra.PMGoV921%XgDk&XHb"*I<kS?+pG__f>%8BPs-IB3g$gk#6`lo81nFLR'W^Ve?@K+I[fVr)ujGpa@URjeN"6Eh^H'$:lT2])7@FZ<IcBW.M;WtY;4Z&
R?uCG,l,n&oaE*WD\aPa?h1e5&.p7X&um()@=tFkHVRMAf=/Q2N8mnh8u][&A1*kp]qt:WBeb<t-$"cuA:r)&5L.DfpA-8L<Aci=m;]^^4gI0sG(YRNM2X^BiUd%Js6EasLE7R+M+.<-)oYScM*%7c
a9'$DOGEli$N0p-]_XAJ&5)Y'319Pe/.nmKV%:Q\^S[)fKCm7[KM4=HNG<2LZ2>lhOXZ-W^u4_^h`%lCnca-!PVFdjP-q-&Ci$1D1$b?Xm[8O-?I_^aJ6E!]kbSKpS+MVF'$&dKmX9f`?D51:d%"gC
a3`&Sip_<o+7RJ+0lfHUVH=0?)e64Y^ZWqW'If=l,tTNbq)/"K9G4V8MgK4*b^"9ELa4I0bZnNRT"q+'W8p^1ZuFoMDnf7nN8a#bd&\;HkfY[I^J2a?4$E=6D%Hc%&;RfdpD@UfA:3,W>rNH4&J<O)
[!n$H+8<84d4<>A$AaLobaZM!Gl$CkdF*k+-(G*9nUL.Y=nBVsY3OdCj<1h[]0?XLA]_ic<nM@.?#mG@kim3EfE5":aaeFK"cO85@<(d._,p.A--*ig5DOrTfX"E+l6-%f=c#W?`'R*Ss5H(50:OK#
%J:U4]N./'7B0],#R$-fP;KX:!m"L!q,7F#JQQhEo1r)L5R/#cRWMWf%.^m0!*$+HFaWJ^M">j=FQca=7K$'Qg39'$O3!;%j=OTP*7#/45im&3"qT_X>==)@(^\0"^$M41!+8hr7gKrhAJJ'Lj["n<
VIMW0FPM-])gr#_df=E7`CiT"['JlFU+/NL"?#nBln$-HY\"/cRoe5_4<m+#Yq(4*,_l&5q93#'W4IONjM;'O&A!tnm"$lsD>1_.B<PnR?Z'5c]!sdEV!4FJM;T@9Ke[<Ns*$^Zb<KP5h4YhW;7T?t
+tgJC]%%eh_$(tTRP6*4$F'%q;_FemIF7PmBj_En"B",rou/hQ`pmiq5,<GH;-rO21BKXjJ%V30F0aSneu'P?6UcWbV8BhR#$QH'EknB2:"B4WV]q?4?.7H+`P(=]mZB9XeOl?M"V`.hY;SOg&$:?f
RIVVE0n[SeJN\;HLgoZYG"f^AX+JZ7(FDiK%k^nsN#PdgH*RYTX9Hu:n<quYpTuFPs2g6j-_W+De::#)F#A55j(r(;qc=MOT>1.O,\cX?qKA,@;\%?2%[Th<TN+)!P-,#t;.(7Rn/tUK6Zl:V=59t/
WhU=AISsO^f3M$W8[%i<Z6'&-ha552G-:GIs%jYSqdMIs,r"@p7*!_OEm*gl2?JanNqH^(WlH>+#ZMJZV)LYr$Qnp?W`o.LjX\!nF>CLn]u6&QCi4gI%oP=4&&KcW)K(a(:%2ehb!8T375kJ'7?%/l
$?VY)60fh.1f9-OSc8)k!]9^I1]rcTaK,i\J400kWW!RcTks,`9F[iehB@Uth!VVg$?</9()V$8s"Dq7YqK:%;"ue+b,YqCe]f;/&u:[MM+5UqrWEKr3.kdB7-"+(_Tlq)IB9q]Jf=i0-[Em\m(SY;
R";3^WDbRN=Cs&"5^p4CN"3g"S*0+n&o3bKYSdbE)=<$I&J)XEC_[X'<!5!8AYr(X"Ir"$]mZ^qYuQ6+f`kP!%C(`U@;m=<JS5*V@?[cg%Yl+?OjFEO'XoU.kBiEAhA?67#+r:#[-I=A+eH_?!L,rE
0<P^bcK1fsl#5*pj`;A.;CI!Qn@IY",]iM+'"nfN9M6$tn=c#c;Y.!;0Gu34gI+X'($iKmFC^lh]0a>G)LmB-B7_5eA$-JtOf1R=1OWQ"p69p4$9U/6acSoWQBCTf9F75$Lj[B7!jsH4NnrT]BPRGk
2DYK<fr![738FRF[+JALTt\i2mYG@1c*R0u92"-,HGr[*3g:f&*JiPCF<E9`J4[H^m`1^L6k5Q)"J7IY1j=u>EC`+MF__pbSg)j5Df;=t2=mTY`"m2i,/PR2'd(S_M^',GMjZ+bJDcji#C<Z)9:Q4P
nn#<<dliK__RQh+d74F9#BFeQ's;g*:m-Wa3L.%9#eO\cYcj,oH;@)?ngfL,^h\u^!*HRe22'aZn]ZYs2iM`iPMH%m`-b%>#(QD6npQL(23f[RpYpS)+TTGoSJ&oD&L][!K-08grqVBZK.P+,H#JC1
&.]WUC$2POp[("+3T`(']RNV6kK!G--)1gBm9?I:jRq@tcE(V-ANJ!h(6>8[@mImB''nO2%P^Z1AG8'HWORYASH),d=D:^Od3d9\!S*3RlO6XL([29;.p8%L(W"6AJcrjkOKdA'KX3AZ?'L%5a-]'e
Z@f+/`o/m9I@EL2PRW,,8[0q'9q,"X%k,Xrg<)_T#k0MlhjJ=cj,=JVr>nmZG]DNSishr-^dV;nA8Zo&CdGkW^ORc#EfR5J5`5(^M7Eb)hW1*i,#P5WQ$Gb6dthDBae#<Z6#_"P2")2(f;R#W>KPEL
[tO+)1Sc8(KCBhB5ce[eNWdnk$r$Dh=[#M=S8ClK9n3ZJ,<7kg;O3$,qM=lN:(&b6p"cX;qn%f)>(B`#g9XE3aV8cY*"FAJ3.k,IFFe=$,moN/7(eTaF/<+p\R)YsQsj":Sq^E>JajtPKH5)r>`]'W
5sIl\CW\#7fcV]q%gepg/:LQs>Z!">_e3DC[$(P+cQ.&L;5j/JG3W;;6jGA\d;m:P=\3an=`$f?L8^Dc4\]!5L'8=UUb[lh4,F6%)ZL0SrInq$cnq(SG*4Zt1qnBg;@m5ua"]VQJP$@UBL7$gf^,c:
VV]<7oI3o$\Il5ni"+91A;PS=+(\aumB7lA\s<1`_T%7\!g7s9q*9VbjD=hH&5\kRm[m9jU_3Ru+fLZc=\8BfR`<2feSqWY>C9mEQ>c4L?uNGglE3Or`1W?+,Kpp'V47Z;;Age':MP^6O`Z-S/o.^j
"u$^PB:tV:Udh)#\0+rLZE(+P>+JlM0bRqioK?dhfg+d<JgVN+LMgtkbOaY,^1-]m";C?gWB;A+9)XtA5jIFjdd;C,>\u<o+_8bG1c^`oYR:"IRLmH(b1nQoe!:b%C3sAuPs608+^?2`)=#[\qE8Aj
h`Ue=rDD)hC3)(D4#F<l\]`XEEbE=P-oW*`DQC:CNj@lD'8Gq[6mYfD(tK`cE(MX.@N[8Plm9_#OgUCor^doM"W;9&#*l'I-2@5D]9?sIUbkMiO[uH78L3(9dN/"C(iiJ?p5)?OlkY*oHqG$#/3m?0
l(MR20$B(K<q[brZO-Di\;#%GHX;9u2+*t]Y37`W:8\&:R>85_/4?_;#o*O)Me#8k6;\KUJu9ku-,>TI6E";"EZcBB)220("jm\[jO+N.+L)G9/Y\&Mk`@BH:&b>r%K4ZiJpfVM3&g+CM58)-#jquq
2oRAGbRtr4:+E4@fo3`rUAl$e<AtDrQ)8l`+1&QIgafGId?=2q[@!YfQI^9hQIA7/#V.cK4t>d*!.,Q/]Z1cL!l8JI7S+G+:/n+8I$@[$!0Dj!K*`eOUiASu5U?8^K*uQARTbOpp:;kEY"c-)_kX'R
Z5(IYm-j@Qq?h]T%+mL*T4[,0$OhJ8`9,A>?He4"'SZ2h$M;C!:.R6"s2W-P`%,Z5_j0EQEDi0?ef\UO2bF5>g56Sl@QfJ.+O=lA):nU2S<I+J,Fj`a!!T&nggTcLL1X_>[tQ(=!&RU2T*Ot"&)<&\
#mJWIF+r]dWKb_^\V]H\3*DYImfJ4<Xi4KJN(+\c(*3V7'(5U8:^)d#j7fp8N-k%;<S-I^DUjUPB`>r-2cQ2$;C&9:.at*YTK80C_`LJrqobNC5`-LEWEc2Ad9>XuEBQ*2odZgSq6aKT<m<OM_3S(@
0rep/Ntq!n+FW\_$`.:(Rg8EVjZl3?6mu>OBrU?ncUf*D'F/4$jC$!=5VIn9eOu83F5/7W>:5e$Pp3)b:\S.WJY^TWF#tWJW8S^&CdTo4d+Y/N#43D\fa;86J4CR1=UR*+<S55[W+XQ_b`*UWd%Z72
RqGC9d7B(WGVX"$d;G/\*,84HdE+urDCchm0B@P?'W7p@2]VgEN'mI`Z3VPni]RW>.%@9g)Ofp079D.+1mpcW<hG5p4j@'a.u-/b_Tk9uQm`d2S:3cas14o_f_dOP:TFNoG:[C=!SZ]"m@mBBQJsQN
$9%H..ADF+gor3j7)p^o+'R[V^ZF@YDWeB#7/(?E=;sTGC1@0RlkYQ<n7?]9"cC@.MrH'Z+-oAonmZEgr*q%n%lP.[0.;.2&\-Y[0^tC&fm"6p0#kW$m_H+H5:-CG-4#hQCN`)oFAPgA/aB3E!$?Z$
ags++WA=/R.T@c]iK8FqaO,DS/.cKBVk76t6Lf&<HiCYi`9]dE4$VB"@D[a>OMAeehL^eK@^<R1Vl5O[X1)lFDhi[$-pK1Z<)Ha91=6\CWB?Zb/)3K;fT_*JB+/mFD3C0YNE9itY2tZ+.,klf,Eg[#
iZ5nq"rQI(CG]`,7hi(X49_h#\7]MCg<hCPJ7,k)7NA$_Fk@hH\^O))L.7-tq&72o)+)M"kje@7=V_D(CT>Z_@VonFi!pc9F_+(:e9Ojt,#[7`'QbMh9l-b.&_*Kao+\4W-4EV@UAb__^>2$n/t<qs
r:DgS^!ApBQnO.#/JaS#Yg6#[OcLYQ)7;!B[lb!hf@r^CWS0a'VmM<LH7`]B`U&T.*r)QH)/hCmCI'h\[<ap3J]qY/1^s79H0hK7MK&oY3N6&4TQ#BNaX9/b8J'?S]QNX6!KJ>pq]bTG3FC*4.cRH#
F($K&^q37jN*i<(gChbR8#n\E1nJ^Y$:RM?Hr?RiR@@5S]a9h+k,8>H-/Tl.KB$kG@^#Tm/RFiZ\;4>YX?sJ+PJt4@'k.Ma/S_^GY59rhJX3&@1D$)-A=sW5bESOf";1#"7)8-r'H+K?s&8[@Qj0_O
&N6Uq/t>R!2ojVt:"H31ojOZU`i.NG=KocV**)V]W+27U'P-r2N/</c@962](mZ"$ig)#CGVNF`7[@0)b2F*UKH$Uq[mlQO*KG1&6&BHE.!2VNhHbB]I^V$Yj*8;b@TOG(-kPUk--iEMmP9:$EWi9W
+<e%NleZW7"Pnhp(,++=$qu_Lrl@*<D;+O49`aEAb!BWi?UTYXeS&5T*/VZq&cE^?#$OmT%ATOApSl/tXpMX)A.h=D]S67MMV,ja^<H[1:.*1NnQ=D&208u:P]:85(fgj;<H#-i/M86f0[jHoKYELW
?/39NRE0*K"JIH;*\qA[Jfd"6))m*c4UrjK^g]@gNYn_f2bOT<)T-nI-;(9*'!1OC-s.Q+JVi2Y:`,J]hdq[eD#r,_.LaE$dml%rq/qK,Lq>C9iC(Ii0i$UF40aIkI)Z;ah).'2S,FIg-M/)eT[KJl
/6]'t-33LhW/:O9NZs4!q$_<\3$5WTD@4o^!QWAJE2Nb.$oWDA9ej(sPQFhN6>HsTZuC4>q4D@;.5Z)?IXViKIsoJ270+PDNJ*G`C7hB\\j"VJDnoM93XS!DVE6e@1t7aU30[si'll^Oog9<_B$=E\
(q\Bp[nu7KP`Zot>14<"fB+BZdKFM0lt`!\5l9Zm@WDn"_;EH"BD?VD@O3g5E;sm`W,c..pj#]/qAd.*aeZtdGE=TmI#2`s]58:C#sF0rYRK!CGWPq'XI[:7@@5WU]B+2Zb1=K>)P*6aA$VB"'qnWJ
SlX)$cBX,bMW"(ec.8eH@$Z-]V<;-/I$oIAj(+^Bi<sOE_[n4jkS5?3L_sth)*H?@5b*T`>Rk;36=(s>>?W2UUp/_6Alq_B;i6+8b:d@O`N*har"+(>.gJD!flPs;`6Nb9O[]i2olW\,l>Ca%baRWq
:`UL?-IXkj+,b>\VDC]X_b4e'?X;p`k?0_?2Sd0"GAu8T,tHR;'cP^h'<hh%`'4Dhs4r`[b'%ZRLC/!0'rEAVZ*$6l@q!R(I10(6qH:i;GI--a-\RSaG@8)@]7'X(+74O-[(=f190Jd*q3r<rbZt_[
Ig3HnL/3I,[5,]m6*AN%H-4U^DJpXBEUZ-JhWDur8iNlnL7))s!856KBroaOOH.ETOG)(<119ud5_YW3Fls6I<g`W"FKq5B*F*g8*I5\54#rF^P?-<kbht$`UKcQW$Qbu!T<suIXso*2go/D5bs`sZ
"';C]=`6pWEc]-a6#Q9#-.^CU2FW>=UtDR_>6=Da:$S/kg^h1O>,GV=(@Uq@3OoQ'2XLW`$h:kP?6n_:i\9?(\9r-%2f1IBf8S#tf1&^VD.k'"5P^R7ZYo&&iOTJmF1\$BliOGTanh[Q/`J+h6d2=;
&j^rsn5r@c)r4?8@A:"YTOo/jP`>Yl\soZmI3YB+U<!+2V-pd;E)bjdee=&,?4Ygdo>E::_JJD*`cXVU1^H66f%QOkRVBi<M_PehcR#_P&4+SrrL977hp?kjlPT&S^W?R=d>L[V>u!/fRGIT?8*lm-
AFhGMTr7,8&o_ZR.#'QK=T#05P8&S:T+#mLZ<*(LI?_Jr]UfP?.P+KV>pABAHL$:Q]KV;T4n_9oam](s?&QGRAJp=-79[rn]$SdBqfePEdQUk2@NAErTb5KkU.6s;J\N6<lXVBhg6+9$UbUD!BRTEM
^!/M`0dK1GOp8!On(*;Os)<,cA=$Cp0nch(P^mdPTp6a[*!164)tKoZ(g]Qg@s(o*U<jf&cLEpFdc7eA.mn&_F[gc"Z_+,ts%R^*J#g8u-(gH9NTsEq2,-c3@g5"`s-h!+q7_u_.`>%Ec\;k<B.>'?
"s/A)ZlcpZl$"*go<`dh]pbKU\lS].X9^HC=@'LQYl#?#munbT(n__H#hT_c2*.n`TsdXHmS-6t;(nEK['>o<bd8Q>DQ^[S\ZT3_JhMjfBa)7;2;5=\bPKd=X-$9jgYT?-n8PMq)$0F/(cU.m$=6S`
`Gj[W^,)GEnumUNd$jT?rJ229Z05@)$!iWi#-&eJ5i=O%k.8=VSlN%U4!E)l!#p[hp6hH/nd\)EIaR]inVQ!t>IL^`#0rU%JJekgNr]'2E/n79l%<;#rF(I?/4PILAr*gbbf,Gn5]p.=$q.(<]Wo7F
D]CFn..DUN35#Qi:&2gkA3R4R*l/Nh66*Mdb@#h:g3(WnG2`E#DYqISS1m>#/0=U'F.R6Z0$#@Nrs8Lhg8CUGNQj^+G`T%>":E<;ngn>YEHX5`@T9tiNt%=prt;7p;8V(B\\cA:mC1oWa?KOr+rVGB
=#rFKh:V>QO:XC'oYgZ:)!Mi9+$He)gui&@2R%>K;INNs2Q^[gMN;b>hFQ+#?MedEIYo*BpZSluR)b0=7U<Q36X#Ii+PB:4Hmd[`YXIa`_Vt&RYIl>IdH1a0"5!6ffg'3`lXdD$IkosZc'XPN;\2&#
3o71.Hf0-)HX"n^/-nrS*$&KJ)Idp/jcA,TL;HB<9=':d\[J9MXPX$B*3&5WQHcqdg]>SJ:M&AM]?\!sS?Eir^ql/kkR83p*qrN;$hENFC<f+B!:!;.79]cGh5ps$)+Vua'2>sccD!qmX6Ku,,FU2S
6N:]\*1(XLkRqA8:b@$iGs[irdjh<U'S`K<`BJH!%..3ICS`q$_bmXnU0np8W-+QrO]6*>MUMo-J\2YUYR^3X;iigC(TkZIeU0%[7s\54cH6_5#+@j$#=5ZAit-huJ-Jm(8#V!)`t>\p;W!X%48u\`
4:@RpWc2)U$8.XC6Lh=8[Y!dH^n,bCS:`H9QB%+#cG;0`_c;W/6t2$rdOV"ReQI7Ka8k6UP"^p!^jq'#CD_UMDfADIa>+&EUf]>LFmbjY/gd"V-9I,q>_PopFa;#_as5_KZT,I<G+BGP6a80J6n!u3
7;tNg:Ar?,$bD\:L'BU1$/+Ke5lnh&An%F($^ModltA1Bg0A=jfgESS/LN1bcJS(*;+FQWlUT.(c+.iZE7dQM"*&p0WFVre\l@^o29T`AT(`8*Fcci2-]/Y\CoVbp/nQJ#lnc_8l4'k'DUB*;X\UX`
5a6uEp:Zg9K5"k8!&RLdY-f3uB_52S:!&AB[k*.i]r"?b(SS<e)/h<)B=Eo3P3`igmB'LY[b)l8%7q@ac<i_u+`S/sP>rd0C%O4k4,EQnj^8:Wd`0oQd4X2=W]#>;A6O1KWbO!jAB"EOVt>O<pU7j;
[C4^A:W#MYJtuG*+a<CSL38Jf"/J=jV,n*XHNZAsI4&*.R+4NU-hIA\H@]7t't`'s'u4C-/O^Btf=FD_]<`\?_*L;@X'LMAQGZ-O@K*=%LRc)RqBbHf30g'Y^fqY]mRSeK[q1-.4-JqYV[LP0E;:f^
L/A!BMV8gA1(AfCQu.][67N*A"m*6`s#ll8G%!=lpu!j@Y7!,i="&=o5?PQ`D,`*/nL"T<*CcPj@75pqGuHQm[0N$)XO<#)o7bRIpQnA"Fh5LO`9`X_/P"1l[uN8kp_3W@&P7C4e'\XR\GK.j+^8]N
Q3HO%Kp^_NN=(2,;9>#u3"LJD-=,giBSg*hmFHpt!BHkUr<#TUo$s8^:84hhmomOuBk4N2"h5E=]CeUF#f&c,Xr?6cH3k!H1gMme&$a,P14Rf)9U2QXEt.?DK:*\e=^P`RThS<4#d^(Z`?5m&)5drO
5Jt/k(mE=2-hM\$e7'6T]Z7#jH_\2P:Urn]DOOeD<bjobk&5.1g[D;;IJ'fofnF!pR%gT;gp?g?GSTP">N]>*l2pOt3r46NN]l)Q&r'n?,,rAe]*c/<M0K$%Vd/c*ep_/q,>i:cLbho0pdX]<c%T\Z
Z9iFiaWf#eD:+=B<Dc)e.gQHIBj@u#kXYh#-:sY6ep_JU:blY3)TS4/P@29&DL!a(CEDT]nleU%BiOEb];dCr2@J1cT3.f@qaS!=JbI!;p^[T8b@5[>\K3KWm0hQD[thF;UpK#`,lmGQhtLli:>^:"
ca#9[1EP[/Li1t,3I4M3)^LM4NnOiUj1dt>*C_3I]mol%p\'ia5-2>dO8<O.L+';Mr!%K\:hm)/`>%eUFVp=nB7_$#**P$s?a"=,n'D&?9Ydf4]/E%ONNl!(MVAR5o6Qkf4qf.^"n>>t%hY+b[(Seh
JW9Mrh'/0PD\p,H/692rI=N^H_bD_edX'c%go4]mT/R0HYE,Ui/\&Fah!sb3<DM/3"pDKp#pi@cZJ\9o.&4D(U;YDZ\nbM]R!9?[n^?"KObajHp/=k1:N<+d#,4tVH5Nrgku*,(HUs6FEjGfH,rd_U
8.2KCU'Q(&57_j+Y7!!t$1*SH?Sn)cp;ACRBF4"8BsM!S\u`K6!iVWAqYrt)mDuUD6f?J\(3=g1\JN[2J(g*m:,]e\>lL?[m=D2G#"q'jT8pA'7qM0Z.5P"3^^<#4n8s%ed1t0iJSA-^FLEPjZOhY6
N+#3.31V5amdrbiEMK_)(kM+]4K;raA/qQD?/Lht*<@<%*J*Q_`,CVB)BP0FoW7%9&j'GpFd0pEr@Ea]UDqic4b5`0eh(@SDXtcH:`rd.CB_mQW)@Yu\$ZY7cboE0;Id?+s-cod!hdSt'QQ15n)J,M
'((rSG*RQGlf=BP4I1X3B_i>7"jjI\(Jdc3^)J\q<gPB;If((@)eO<a%pFi\a+Og;pR6h;_KMb*i@/=<"jX,_Hj4GM"Y[a!0O8IpB>qq+LP'S]B"ldN)+oBV6gn2TgAPue$1P+X)T8(5e]:p&aAlj"
8.T9?]k81<)0Bmf4=C`!'"6nB0k8HfA<+t?.nb.u;>jdj.UH4?*1Y9l9P-RQ=3[9T*nsC:Pt\%/>]B0E]?_Tpk^jL@>,*8U$*,8"4G:E*Mj#>4H#7[R\PM^U?lfcJN`1+e[DRi*QI/M(oplpk7Y9Ht
CCGu+V.E/)2[#7ddTJe(-c9EgeomR4&]90hX@`jEi=@j;Yh8`=Y$9hLWaC_5c:5kVeR_ZTRE**<(4/ZAT[(-k4,V;ui6=VpHI[K?&ot#[`ZbiJM\Mp]H\n'@/((1?$?DoWnHQO\]HM2L#=$eiSIeis
9:]OIRJ.<6n`4U*$A<S`=QcZL@`hNR7BR7)oK2t-.io4049_'*Q>1X@oM4\NK.R6nT'tF&1pE%VJ9!+3s5a'ZjkJqAd3XF;#c7GXor8rI$a836St>UK!bUK$Z71LemYk^/##6rG>)DE$R`C*iF<102
JCEr3)j@AD)r,b#G/jCf^5,B.`!Oh'BF"`d.$<$u[^pN$o_?J3283<3;Y(Qo>T>p:;B_U<lH!T1Uo-q]I!3uY041n??Xb3@UATmJhC#Qm(40%XFnOO`Z,qCd$&J8SGjfM"UJU!L+Xf@e5.ifFf=tl#
^Y#6)/Ddb#f?(H9:au:^err-/%[^uu;4gACBTruPLu\=lAikf@Z`OiOUO&#.S";t>PK1.UFr8\gTROD%*%Y`1CFZPb[PO-;Kns5W*<hP'a*@P3qQ-!ac'/-%gL6LC-6@2*n&poB^IS72eZXVd5"He)
S&_:qk:'Nr(gQTk*^(>d<G2o7&O3YgACZ7+29mV0-]e[$]&O'Y'>>O0e;kp]0PjR63,ij-a!^q_QfAhccs/\>8pj,LU/T\BDV1urDRMYFUc\lZ-F6Z)/\LSlP,EW^50?j*o)`K/(gojQ&:>Cb24d1G
C%1t88SgkUhd6[Vb!3t;B"H>QVWTZ_%pgIk;nthYR6S&H_D\Y%9u'&rJY1U,&KAt?!)ob+c+BN:bFS"VM+Z.\UU.b"pV\\CoVm;HB9\tLA@b\$<5K^AFH`ep(iB+L,@H`@@k."=SOXT-L4"]+$:Q*k
Lq%-h*A!MV=Mh/"iZc32cRR8\p0\(ReRsk6No#O=5ODGFEY(%\$Ma\V"Q<5TfMSq/Nn0<<[<\7-C2K3-5)8_r,ZiFiTE1.[lkH2$jFBK6B\pbp*9pihic#'%Z&tW.U%4gq>n>**^krtf&_'u37>K!S
RDs<<^.F"m#W"*/nk9HPp'%s1"]FA'9&)'#,t7<\;0`V85q7)i&Rh>;AG*G(.tAR2&hhqoNY(4Q4t%t->GO(DRR(d:@k\SP=4Ac0A!<,0+7(&P]V8lke7j\:k0\Wp5&_faRmNn]0;afkGdG"/c65nV
%GCN5`(`)NpL>-p8'57u+opq_#0g;$3*p(jo[/f&[O]I7kCY&.7*],_CW=AL3(Dfg@BFLB0\fj0O.<>m*D+#2*qbaSES;miO%#ct,$h.5M(1a7)FN9e2f1Lo;\$O&Ql/Fi4UC>cd:#kHpj\-?0M77b
%HC@#TC[hJk<Eo<5K):V+?4sSZ#67bidp:J2fSQ^j+RA5%:QH7,mM)!/`O42W/47o[JQ6;<7]039Un`XK5XoSGfdn@2H1&e7G/6Q@3'&I"*aPO=WE*i37c%IUdUL7/f+8n/2_GJrXfOiIi?[AQnPs\
r2818<N^W<1Pi#(XAD)t03q*r94O53Fp$@3EqT4ken`#dnD#;"H4[p;Kn\J(g/fng)&t7mDDH'fIkeH'"j<dX0#.([?+D*QKIgYTXjlS=/JWA3q-5Wq8.LAO&:@16qD(*6="HK*g^%kY6V<."ia0Ms
Ro\Pr/#YlC9iPj_A1P-%JFsBYB_U\In%(lnl[5>M"jQLol><<E0rr)Ngu>I4M%GY$VeuGH8kfuL\Sr%M#WD$GKks#)`C&4-ouPB%[.+X)Gl2A#m>sPE[!Xfk\42-M^:\jW!s?Z]^<]/sFIPfp@!/AK
#Gk9n-$-tXd`eOGbcn;ILabN$G)_o+*\[WE`X5=k`4tpt'0\tW@@ss=3AEsNa!2.DCI"!\qZNK-)4S\1VgdJ](Y5g4-567uX`j>*?W]sYbD35BBTha1GmlJ8fV/N$jdmBnna8UrLUI:0MUL^t(nb$B
/%:a<%e@?!?8W"R9p:K#s7l+q2cHj7l&Vj(^LSj-3?)hKMY^2/dCA#2`-c7u+cBt5De/gPnmuKd7,"]VLcG`^]p3qm/Mr!nhI0gQ@^cVTiVd.dD-GH#UWsfl_'kQWm:X:*+'Nh+LEOL*!X<Hm$C*PX
Jq4O<$7,i3_mN9YdIE!A]>Qp\*HjjUn`n_:02*U8'T<6=[o'&8GgIYVT8lu?BH`]%6MZ>eYqmaK'usBKRWjr5Za033)e8QD"3IW.5A)PIkVgNHI'!A1W"nB$58Y+f(RA:)X=:k,\JP[HT<.Q1!)>F#
D(Xd-;_/UQ@8d6:Co=[TXm=_&8MK.,fC?58OQ9P1en"0!#2u+,rkVgNFL9P`!l2fp)/'&nnVGuCs62grqqui[Hn^><CPSd@HNJa3k:e[GHn3iN5>LD.4Mh5#rJ$qN-E7(P1@>RR&r<b*i'6reYJG$O
$0'gDa>NV*TA_Ag%+/NHU5@Fe%U`C+ciOq$Q1R`$G=`uh>1uAR@q:=]7uq-ldpRN^j"dS#b0'sRo&+bM85Z\Q+Fh)+%^C%$Dk9/)4qt0Yn<Ytk!6f3^:WpD^H!&3la,$fBj`0%?]mWdg;6F*I/IL2S
O)C<eo`]St3l?$,f9O$XQGgep+/JYmUMheD_,c\%3CsZSBXHD-AKhV_iKcmLb?meC>TKP(NJ$.ng7c/b2!-SXNgBqJ$iK&4A3C&1g3tOh^[O$M$9P-W=*?r#pC\kZS+%ta&UktF":jQ(LWfp"CKP*o
DdULF4<S2']M'<-E\G:+Qo'^%I5J0'J%`0F1]I=//$kh$UD`6)1GifPb@oCC\@5rS$L`(1lKaS<(HgkZU93a'2CX61N'.b-me3<ZZbuA`K_DW6r+$HDj1#S@+cNC.`"48@g/ZNMpda<=G19_],Cj!7
[3cXmR\>D+&CdN%YY')\ft`oJS8>QeU_I8>MHJ9UKFUHk8[O(V^(.CM9^:2;cfuJT\83s4<SH&p=;h1KUMC7)";s:AB%-lO7Vskg;02](9k/^Df8:nF`O3-Y<-FqV\[^_B2"5^X2i$9]Hp"'$anDj6
/76lp":_@k<V-&!gl\X:r@f.-W,cfe(d"ZA?Lm3t+oH4*aTQr`pG[B*LeoK=1/lbg0`]jI:iPu.VXJr:qg'Q5<8<bt;0H#s6[(m(IT5fM\LYS$8U#kJ"?0ZBX26$jU&&(%%aBuJpo:RXAs(K7bRJN^
l+H^70abUgN$*%'l(kj+=VOe9IC4US<>:;7-6-7?iWLn$,+4sN-Kl>S],-R3foH<9*`>*p"eK?@4UQ:[;RcrN`]sEK6.X"97\mMW4b*[UHbm;nf#pYK!tq6i#g8t6'V9HfoiG^3&He;JoFGaLguCR/
@%o&r)WBrD'QR.B65C_BMC(MP"`Tk".053[N*Ig=a[/7aAgIHg.B9M]_jkN/)RiGK=oLOjQlmVI#LGcB/p<oRU4M!Am@87&Vh9gN-,"L4a0sRZnG5I!S07j:W`Gld=mtP-g7)l?d6PK]JbW)3+??7i
ioZNrIQk56hhDIV8a$t-a'mPu4FIn)Fb)?miT+G,ejr-9YK:,&GV"]4YK%f9\:oA3k&T=LYk9HBWZuu(WXd_=N-u[j]8f(fJc-:EUkcM^&<VEoU'`_9JZBYd["U(_s2Ad3J$\G,(E5&kPusl$g1M;I
M7TfMP&Y=%Gcj`RE>n#63N$@Q#TI3Z-A:crXI*J[pA@@*k/2o*YR`\fWVs[$riJ%\,b<%q1id^!pr]ak"\3KE`Y=$JE2pb=JSKdiFukQaY1qpfr/P]7J'n;fqA3]Z.fU@!VP>#4Wkm[Y29n2RHQ(Bf
GoN:JWm5fq!tRlGDB%W*^X]%13/t>h;nr08SH8D6g+#!s#)p3P2Bj8:#O#"3lu)<'[WJ[+%:MCC'i4p5#Upg6poX:a::/J.>sS83qIY=ul0r0IbT&*HK%Lc=Q.e7<he(j*W;uN$*,edp;'S6[qtA[<
X<bE)LukdAU3BQuj6"VTr)f,JSbL$*[f632f3!J:QkD[d"FF*^Rid3<8-ji'5(0d!fU$#Ggl&IXft$bh4pcR2PXsi#aJ\0r8La1?cNZ`^BrGo9e+eAn$#RmDdM:7R_8n>e?bsggAudAsNt'QU\?Y9r
i,])Zr/f)AU@<G5`]\pSEp)tSP?2tpa+>C3#e?NVO/f(`H_Qo*I<_U0])`@*p>p[kmZ2>sF!5&Ef--Dh)LaAI+3#Ock^0bF0*MiTVeu(`S"UI7Md"tnLU1>*D'e&ua#72^[GpM=!paW3khd#j0dTfj
LU[`hV:TI;L!8R#L)&eN(?dk[*_ufX+,k!f6jK@b3?J?PDlNKFC$7/!X3H[N(d0asTd;Qh95P)^Q56n#=H7A\HPFM$<V,=sG1Si4N;8b8hXD`am0;l#KWH@p#].2b^5"[KI4.Lb;(q0N'O::cg@S6C
dmOKC%E<UF<_/,_+2l4:Lm8?]S=O0pW[.(e&7KhhE<**pnc_0ZJr.^mi_5,X<brSt;+7;0[e+^RN4<CKVpoo\^iX@ko_,:k#Y^98X+:;^>i\GJc<B_t:7Fcn9i3"j(q]c$[KAti=4b;u,ko!?b7nKP
]V5ub_sqHa"@LhA(7'kW,.A-eqbI^YXuuRdK^.iF]54nF>8XAIXirjmb3EppQi-[%K]"_H5s5?LOW5*\8f/!kBR[DL+?$I&Lmg:3WeT!61+PTSV+-A'6-0"(/WDnk"L$:o+7Lfh[@NRM\$NjP:Yo;F
m%n#%]pX,\92'G\s/:.##h9Oa!caY^AX#n8nLcm[EN`Za0_U+@$P7J<KctR%nShoCVD.$gSU^Po\a"/\VCI3App;&D)dJHfQ=-P*V.i.jf^7naAon5';2HaDRC%u`Z>/AIj%nMS2eSBa)XD]Nbe-TM
Yfr=iNs@5/h.-iBilR=r,JrQU/Ti##<^ML[_j8T-Jg9Pb)>bb(6!(DEFa?/e#;,;%0F/X%Ga2B'4e5S:@ZIHq23mY-gdq#:mTpVseY*s@!9RL)5R"+ZbS<t[/biI,gOlNFNo`5FmS-2mqb0h--OqGZ
j9RK-s6,hHFF4Y1"2h&Z9F*JoKCY3RNl,QG\$6UF1MVl14)gd4rGq;*\NLoI$u?9#YmfBG@TX2+!/!CK=BrD9BE7/CZKGVcgM4=G?576r<(FYdXPm!Lk=d/*Oeb+@B/RZ9ik!P8$ak;*SMC@<Z:eFk
3nqF-_J)apmGY&92E9;@e9a6bOk+3)KH9Pu`V5P8P[WRGLFh)L)jG1r?p\kubIlI#T\sS\Y,gM`;LeJ_E"<D\'=S;RdBpX<;MICSDS<fdcnTt<SE")jI9FR(]DrfBC^D`6R[j-<JV,NFbl[4mMg`/^
1b1;"et,PB;jR464knt-9,lLMQQ/1qn-^[g1M;n,5e9,-!!7WKd07rIPqm]^]Jd5r[DFm_^l*qa;?)=OgqXRk#s@qk3,-m[EZhusb;<a0L@4GVKBhKBC&*#SV>ZQlK=:X/+>:.Y8ZeC[Xj4^rg?V:J
9tb*.$Kb/i!u[$"*]hDUIl]3XO`!H:qLhqF19V^P+-_inC*/ZB:Vl;TM-59PGaU3C$!j!=lBDi)^*.V0m8_!ZlW#Rdj)6P>U[hp#b>P3:G\kf<Csm0Mb)>]j\YPZjWI![SlZ?Lb&,EEJ\e/sfPN<Ro
_Vc?4.!>M*,-Za$a,q*<(\H=q<$@.38AqL:huR.-F'N8H.M8F)Tt%j[4NQR"%F,H%rnuUVmI#M%,3Dol8"&)XVl*t^\XKf'T,F?4<pY^S'8kj3Wg00VcdaPRXh^bn4X6s;g"aBrX/2N,j_KQYW`ct;
;Bps'pK#U4H_fLj0lCa3M?e)X0Ta[o-q/(g8/\c79C7[mIBXm];dPU+]"L\nR1mWg"p"nrV&*RRYM>qh?5bOud'BK.<npmB:rU9;>?7Ki7>P2HmXES25nAh#)FjL*jeA'+j*&#M`d&=Gccg>H*6cC7
]/<jR=:#@le94XkSkO;nr)"l@[2rEDGc>PW_eG6\Fi28&ZN1l_@?-K_B+cqJLE_2lrb#,#(`>hrs,iK$dt\2#HXD@hV;G&Sm\u**%48X2PZE)=m?o]iar(%B1)aW&=2DG"JFVFl,C<gZ>B%<mRH8jY
diWWeL:nRaa.<f=2.DkSs)h;GTI2&S#cfM!ChaN9SXW`C9bf:#kJ[d)77OhMV><Jf#$"ZtWZZ1ncJu%7J&4>?],p+,6hsmefERUb9/H(;X8&+s*/@m<BsJ!^1,/^`4npClg5i+.dR`<m:558L$8Vfg
dEVXFW:=nNd3I&B@o@uM;XZ&%&nur`'s%`)QOl@;&X"_["=And$i;,n)>TI?8?:0#_EVbF&tN#E)<2D5Ben2A)J@U(C8>In9FuWA]IoQlkPX-t(m*@Iqq`<C:QpEK:hdLWVr@"s)j0=2fgPX*[j_Y3
R!<%Iejm.9qtd'p"W?RXM^)(T!)!gc2GZ9-7Aah&jaC0dMN[*3A-W+qam5mO%Hj]dR`iWr1H0P@jltM?kM`K8-Df/qA\,cUD6c</-G.KZ*4l#7O\0,*)jUOUKpege+rKg<`K;9d8sNlY_ZP=+Qbb0B
Comgo19qoers5Z-+'N?k)2X/tb7`f6\f0[bd1\H-bLC5W+Mo2;'a$SIeGe"mm?/%*L@eF"Djd;/<fc((FS7nGq:45#iZf#AQZ7lp]&'S@[J!P:b%%Qnok&=aU=F,[84]:0N;#$a,_DLYh>O,&+BdG!
T?A+)lo3/X^MHO+gui`emnd:NX;SE@fi0;_B`bY8YBjrf!*IhglD1%-&jsit"Rg\^OpK'=hdj82U^ZB<I?R%<G'-$5Ot5Cj=Or"hFLVT.H&-&[*"o\/Z1GJi!=>Cj9Zl4:F6-lBAU*U44[Js/:O%UQ
#teaGi,MPJEJhK"Tq,e%9PT]:iL"dGXhKSa(-K'U2VcCbg<G5+(plUJeOG.%Fs8LA=[60I$i!)2V2b5h44,hsN/FK!.glbPbOX+<H_HuHhDL<<-Y#DF$<u*g(7-SsTF;Kd/3o&gG\21(Q5>mLCPf9a
IS0rYg:*2,"T^Die;Q=>U5ukNn?D>=(+pkH[)qrac[W*l#r?HR)nBfeBYt^mS2>i*BoSt5W=:jceEseSYGUlNDf$jsk^>05;@kJNN+k-N11reHQoi9+UNc>'bM_b00(oNB0=O$Plg=D<ql>e?7fd<u
7M*?4]Q9u4Cs4Q,''R[KQCC7)R71JHH'o:_S%`""pCim6AAhZ8mG.\n?0%hgT:nqs&]pF0&P=6X)4OU&b'uX>-E,71WU!8O)[s)1;C(`o&js1R7hBk4h?ghQ;-_7kT6,Z"Ss4T&j>sKI-TJktK<bAi
Z&p8B>&H7S52G/hBd^Z)REcF:k+URtf_tc^:0u&K"`92)GakO>j.NtD-2#)\KtO52A9iT0U>9A>m.r3m/]lMJG34)"@R4%3b5Ku2hPQ7ao?#]^4PR5A>N.N.dYeOIgVhMS?C=BB@ZnR?XpO@B;Z3\i
qChLDdm[Ior/]@Ccm0p>-F$pS>iWtkFoN2Aq<4dc<*b\malt(A\[N5d(op+PAM$thiBpuSQ2Bm;#`]C\]737-LB`h/_P86Dg2U-*jI:Had^m;6-kVH)XUA*hbB"5Z@/OM@!?sNpW,lBsIW?Xk."BY4
mN&-A&onVDGuF+@7&O?mPMFLBV!_,+`!JE<d?nS3n+9Pf2I=j1T:UIIjp"*9662l%FXen@pAVpLkhQj^`-?G5iEfN<Y7)-DA&$5-o_+EFMsH;i^PQE7IEH%or^1G<;m_nd.[Dd_rtu;B/gDR<<4:YC
SWA"fpI*\%DrbAT44l0'dG'qg53HBi$ZadK[%<4`GD=V&nih)>Gt6cCO9TqJTI6Kfe>=OIhW/>^!TOO#e!&F\NI(i!+MQ.GP`Z[CVsMc.WM8IO+":GS8H[f;'%Qp7%TCiDBq*jn,A.9A<#Fq:ZI+Mr
W/d=Ldkr>J\@8cqDC_.\>q)nnHLf27mLlp%]hGnbQpB?jCZo1C\lL6"V8luPi#_4Jb7tD]6mLO1d3C*UBN\r_ka5>unQW!L2I\Lj0mkdE\5[@8S"WnGBgm+D!nI31#Dl?_MZS]6&G>"Xe7F:*C"!%R
<FpYl"`uB)P;]s>=SE9JdU,5R1i8qelGJ&Jo(o]oo*`7GiU_[U&&`egU/`b_)+/IcgY9TYLXn:I_u"gTZ.`Slg,&1U:MSV61F\mS@[#WT!AEl`5,8aY6rJLKT2[;)P#13PMpnKF>j%=sL$2nPLst+H
86b):--qi(H0/AQU.X(Hcg-o1qbhB)\]YiT*WL1=jf7jPnnCD6hQ="?$Qc'W8t#@)@@f#CgtYrX4IhXHEk/g_BrO2O<N<5@+o$Y4nMg/9O4!ejM4#T%V,5)]"j?&:,@c(D<s;AA@,QtA#JHegnqEeQ
k[Lg4J11>L^S?<Bo12o;d(WO>lN\jRF3Wp<V$tBFE<JpE8nC'*Xns4ZYcYKQqsS;l,`:t'W-kH/c/PLA]`T:llOa$`G,;0%[DoXl[+D0Ydn[%l#*q@fkfoelUtPKNEL(IYU!E=,Gsi0c\8Kt%!<d49
h<*3)?l1'pK`@gbc&YUtn&H"P]C!+`h>+"IZR`bf1D.gugS<W&FWN'Y[f]r+KNW#ps!sN3E@6T1Pq;@UcE:@ga4*A8dQOPV-c2?Mo?$]%+PXLL,GPPDa43l!:9$ETC4roa\>)&r#N)1_B*WGsr96R!
=jQW5iU[IDCr=E;7VuANY<D2q@i<hMI+$4os162fWn@n+NQ:P>iMs(&X-ms&<I)K,WBAq)`.[^/3.4Ni'QQN^7DnX9Ze3*B5/t5tcJp^A>Ad*`K`Lr65]fjG+54NX$$$c(9HV&QlVUMaH=KYWX!b(&
c'h(_/k-CQ(r1?%OQG3aP1c],)W8m>>2l)5<aqYifFPD0&-a"o:pIQd(gm1++QjH5la'6^@^Em7(eSqlL'0K.Spp?<blN^ZEu'NK!f788J)^-L)UfVk5G.c?B<]h#+GY?sA)an"(p4k[*n)gZn2FmM
CS$CN]7I!B)Fcc.F`J4eX$Os*U+om((W]as6R<.A=-8MFEmJ\SE#L=1aLYZmhK/qJ[-iYE,,<+Wkoi#/Z!@R\;C+e[$dtkRBFbUT;2/kc.1BF,^Vt?6Dfgm\*qRc"Q.*.m<B%k%9'AgHS&(]t@'Q1q
(5"&:mZ6Y"o:BFfkTX,lMammNN?Be+nWj!83nt##+sq8;2/PjH@!uVSAL_81,_)"CQqk;GUaqOJ%i?E_S".5`G*&1V0F`)45Kj*uWZ$LMC(QQ&&)mOq)u;)=$OG4&j]1Vlh9XB]9Ci.D<AMs-8@g_A
K=TAfEb*"18K5R'."o`Y(Ho8S$g)CpZ2mT@5Fdp">-5B>8X&%k1>Wib53R[@'kpSsUss`W&L#sn!.DGf3j[>;V+;P6i@^m#N:lqA,g"1:mUi4iG)XM+)*ig9mmGL1-1(L2'`bKSFEWMDl)TN+CcbH.
ifHT3f7"l3V/X&jM]Y-T]>B0!fC?cm'I0Sq[CT\4^cr$-1($e[b!Zt2)OOV90Y^ni&OPE/FmCT9c^mCIU;sD)9R]Z/YDO)'^]55Q3+\B7F4Df*Go`B5S9a:c]38Y(18a5Te(L4gI74Y8c-qGV6cVSX
Y?1LCq7J#&)*P^Nr2';Sr<Im!&:PAm+3ia9P3f.\4:OQaGS)u?N;Uu5A#SP=P:$48JW4M?Q3M'-cbH)[Z<WKW?92N^HW)>W[b\C#1UAW#P0g!OjP9%3.&clnc:"nf=qshL/_[-1i@j</4B_eh'Us,j
q#ZCJ#)uW/@$5N]h/"=r(^scLb`C=sWDWXYG]lA@hSlDYCIh56l]J3i)>7iGEC0R8df+*l'5:U-*)ZR<]:'76I#F;X`Jg'Q><Tn2JR$KM:kl$)HM5kheLbc?>'SlU2CN:?TEtKH-&^l7<2*&qPpET?
$&._/TblNbmVGKhqQgNr=GTd"9&iVE-Hf0PZ;.P+V)f>Z5/C]XE)[Z[n)J<bGE<%+6u83)iBBled,tc&\!fn'r.6KtOZ(O@<6cnh-2W6TQ=X+[6LS2m7/bMU]5%H@S=kRqYoSu4!R8<mbH`gjbZPs/
'I=@QLUt'fqFdLD4VrXk1/i=>3*K=Wn$8[BmL[sjVhd2_7\Lsa8D.H`C'd.#ilmKoB2R_CN!eF!*4hJBCl/dF&<iq1CRJ,j;q?VD0e5:E`[,@jWa#<DEJDgPW\VkPAK6H/>G<d[G2DA;Qsr7EoTLSI
ASX1G9/2O6]*2&E5S!Rlk5G,?$T]b1NsAEB$95S6bp2I>pU%Ea?F2:qP9OoVm%lfb/F#/Fk78.fh7'_@:=$[)%Nfe/S*?N%$QTl89R?]:`j%4:hY2UV2h'eJXP2V$0>:l-nf,DPi>(d;`"09seYgTg
l`@M1I[tO@:[CdLa-Z:ueuY1NY+5+jd`9skNVE]Z3OQb*7d"?m@lK,Oh@nfATJ=,]T2Jh6$&G^0^4@h/5kk8%B.Si13)a5UVF"6s_[-X!%WI#_:S'L#:SD!gjK76c2\'P6F\)-(A`3L[fnFa#1bcE@
j*grOI!ihLKHGQ0/eYqqh1f8fEDY"d[0_n;K]e?S2[upD/^X7XBk5pdp(&,3[JrR->"QBj5j@.4Vn!gGnsmn`C&phh-QM'*4)W#`<5.9#a#>uhR^eJE<J;X9j*?'QWeK5<K1PMIPH[`34]mZWUO^@"
Y_jb<_@[4^hZHIMLRHN``Vcesr"PR,<UuskT;'jf1H]kUh!,Uj5Im,N^_BS^+^B&C48e'$$W\<n<<C\L"jkupXZ%?&QFZeBP0E71Ku^:eoo!F'[(m#tS9RXX!<c:0E;NhJ43@!XXde<YKt'A`gSdO1
3e!T8On/K1s7eG'X//:!Zpj@KNjIG?"cnY-gVBc;D22?R\jVSgD;)jU`OIgT\E$)$T7&_J;ZlhZ5O6/?pK^[t:C-Af94`5L]E_8&mLap2r/lu-5(YOObMdWX\,,QXLTS:88E_'>OD(KQlRh&_Ig*e;
Y,bR1A[O[VM,1"YVL+Jo*(lmaC&W-[Xp<Bkg[%7Wd*HRq&3%WBq#HeT+.If/g*-W$k]fl#b0I3cCgGNIQo<.uo$$.Fg-VsVW0]lJrU9l@T+VDf80s:_(al$VjLf5KG?,5AcRWBt27n'(3nt0W&ur#M
1?NQ'V/fKr:Ya8>*N8##3Bp:s74nVeNagR+TUX\=:"_\&89+4%c7:BE'*Soqq,pm%9,G1+`.o*j'G_%,<%%XE<de@#B3T!<!:aA,mT`r356n7g<WGm(n5O.rXD(7B#`F*i?*l!I#YH]:&M[k2a1Ke0
NTlU0:cR_)^N5Ai^`'VTq$$^\-Sb1FJrR,uiXj^Apt6aUmr1TLDVRuM%nR6M@&iHN9`mV.@4hYqog'Mb_01\&lLLu`&cLk&>tt<6G&=]U4B'4HK%],F6D?CTn@R%7PQfkbRf%?>_)?M/%`_ll7Fn`,
>nn[NTP3Kn6YOWTPN0)5Gb#+c3nRp5dssVl7r+p^jmOVNLX/8kBd-A;h2hEI+oJJ"1iYLSm9cpWh/#X8SpOi9`gj2_0]&g:HHNGb<eC8!VrWSOXm+/j"D@GGer6Hil%N^nDFYJK\68MZPeWXORFjSL
"p5rKknLRGd'_H&h(lH&cT=?H*$i#-kLqa(R?Cfl-`QoM.\-lr6OL4fD2$=AC!59)HZQZADbMS-rUXdI(YKmGX998ONGS(J&<95(%ASNM6`q-LiMl`R*?,[m4@<t]fS`ol-kbHU%`9hB`Ff#n!/RdY
S2uF)i]FZpS@8iJk=-CJj#VJi?N_Nu6uU&o&Q!iD>1W$(A>hB\9Far]/Qq,O_i_]bCI/9(c4o4S7ikW-38k+&g96oKD5'GO9k%<7&sb?6mP!$]K_1dmNtuT/%4p-^ojH&q9/)';CQ]EZmN2^GF_5H\
r>3O6r<C:EKX[[DJ;ils9QA:&S*`lpHg8de6adpEj$>aaF0'?.P)%K1-*9a#ZnbZ.5;NMhWY".@>#%WI,:g/$-)UN*BEVT1ESDT#;VO--B_WG"@3,O8BFl*J(AG*\6B^n2UGPr-bu*G_cp:1*7t$HT
jCg%7X!(1Ib7OuiAaYQK&T&7U*J96%J62?+OXR]/rFR^YeZX3Z-J0$(MS3fD'Yfu$+--maCSo@4)q,mq!O-Ot]\M,]/[-bd`S^BMP^@2Oa6:(!@:/Gc$/I7rhst&BMmkoa,Gb'd]ADUoI4$>@V9f,[
4@b'\1FshUlXV3E7b_n6-YN,P%43E=fLN;3L9SeN8),\"1NUQe!arBXjn*'[5_l3T_m[#rR+$c6eB-JXk)V8^FSj/,)RQHKs/[0&^fWH0<&^oG@D/_BR,AGq<1IW*:SuD.:?`8a_n;M/NblD6QF2P$
5RsM-U"GuSW'o?dS;,OHUMU6?B*&]sE=V#6+Ig4/H[*W%%4V)IVd^-_Ku`%LlAWGO@5,%81nSpLW%+`*=Tqb)Ll)oA9*scHVO3qT/KE_^QSI_df-os0CF&S.-QA&\A3//=C[nZ#QKCEg5+$bP&;V.f
RYngYN">"Epi4N=Z4m&erY'Z#2?-\0S3>g#d_ab-Hdc2A6(Cd3?@M0)W/5E6W:'C4W[pBB8!s]U:XTVK]\k1qq\^Tt%_DA,r\/[V@6[]H@HH""#h5,"dmG-]4b[\9[Fm+GJ]lPM\L:9_DfcAZSrt]r
S/M#Q-dsr*jp2+cmnIi&m)3CRaNV40DE+%YW`t9o<B8Bb`OW$13=qA2r*S`>^@IVF9]7T%F;ur>\p22gLoNIsUCfK1U8mHjl75(42TJ_:eW<F_r/-L_S6*(5de&eER@@+n[0V=*6W8d,ZSF[gPoAI5
ph`Q*89A,CRp+"+UK-=qTrt$L9N'L12.TcY%t4/8T*/a%q0./6Y&6)bn)WYYR7dfZp,"BlEP&"PbC8/&S7ue#<i6;:)%Dnl/PGWpf@Z@,GEu-"edFnn67e#P;8biB[<i4:bfc8SP8@O-:.7J]=[ru:
Lo[-da-.5@er:ks2J)49IH=CRlH#=uTumNr9!24FVOdui'5ce/7uO%\<7c5d$j-8\Y[OOaZ1Rb/Pa\gSX[_DW(kJ))C(WQm3Y"ZV)j]cUH?t!Y/m?ZKJjY%Ep:V]UeXWnjj\*H)lTGYK?poh3G<bX4
l)&qu.JE%CrOZpml8c6?K&=JZrP*hC'mmNLo>LlY%DY*P0M!IY*gA9`N*&Dge(GfHrrP1FJ*dcT5M"_Yhc`BaW&uK/1_jIWgAjhD;0=J4Ml&:#O4Ng?3L!p<)]N+cC$m-`=HKq+I#b'8KS>OD=_`b#
;QrtZ`)Z:D-nU(<;,eQ]jG&-Tl:"^TU\'u\6c4uL6N:9u)!HrYqH<@Wj-WU+FA6L+7gd1V2lu9RUNri:XS\E%eYEFFD'<U>*,?Mg+DK:,EeWEZ8)o%]I9`[n^;+MWml4X0!PrdZ<AD@^OmTt$lQK3$
LSQU7R;tDp##lS=.Pq!#<'<^r<&J%%b<#B9'<oGuCr4Qb$9RR?MX[JLR32(b@EZ\3pR+Dh_2cPe@V$FoP*4ka0V_c7fT)A9)A/j=BmJG/aLJ5]rZN82eMrD^I.1<hL$?e[(=.-/+hf$7L'b?NSrNQQ
`d:l2r+N//@,GM*\oPI`_lRQC^_4TSgiL?"aTTkoN22aufI!YEju7ep-]Z>\[]@.hPttFA')Jal((2$pc-,$o6&;$<1>RC=845t;WJ;H;,\MkrpY$OKVu0LmR5,bV9[_qU=eObL;euu'OPnU=mh"7M
fRil+b=n\S"T"%r\@9Sj8+G7`;IqdMYK_Ze,\g&]:l;u,GI?=a5$R0FVWc9lpg&2b,jXC^N?aQJ%qA8rp=VX>W4Yr-0Cn1O^#O`-G$.6@!K6"+\gjMC+I28=+Hi3LPP\A5`7bFcY(Bau"./:W2OJf?
YS-jm1R"BJXJ#M!gEDV);KllMed%qChE)WuT"X-Q,3Y:(2-/]GiY/s_fioo,oTMU8N@j9@0;O`bL^+^uOTElaN3]41CIe(dI)$"X3Q6SDUiLG=3?l*Gk3@Y(-c!!J4dSMkWA/U3/j)lbXpkm>K0SfK
Ugd`]h`k8(^N;rnOYsaVjc-$(PK&n\WWuHiK4RD@qeFH+EWoH.S;>k:n1i:PrZPM`!W7kdVR8eJ9'&,;p@6c4]f,ZF=OqiA+dAW6)B;okR]e]V\sF8'9,'#dK(VA3Q+'.`O+fl+,$SL#9N+_,;/l,'
#Zr6?50l+?5!*AQA[Whu;rOuOc:!7;$'Mrkk['oZhW8?>:CS4XpM'&X)mr?*\;Xr@ojPpqi\c+M3iDrK0P"KiY>,nC@o&6GW#/uUk)WsVL=qRZ"fL_<GV/21V$d5cP",s[O-R%*LXA[PmGnZe\qPhY
+@V7jD%-tt>Q^RB.9LdHDGtR0b4*IM1%J49G&b<ALO:VUka;tho>YU(;Im;^OBCN9*e/u:Vm?N@54uLW^)XVJ.![Hc3B&=ck@\i;M6QMm,h/3LfNu((*0J!1/.T9lbo'U,P>Rbj6D+frU/oS9AU?.D
n2ihQ?G5.H![)#l=(,X2'j7A:cW\RqMC:,?[h]$6hS#72C0Sm7gda'Ng4D&m=_"_+kc\C0(H>K>$/a=t3Js-_GaRXqVOL+bgF*19(0u,<?>Jb>]V="_6?'WMGik+KX-bUej51J_96gi8o$?lc!+AJJ
EG5Ge^[O<.AP@<2$,7]9nU]XiCp[>?2t.jkBBcjN_I0IBMDBL0'Z";9;T9X<RRF\[i/re@63u4_Pnu)sL38):Yh[^dWmAID+X2h/V:UHua<n?:+EXTchd!FW7pK/fHr[br?ZF#Q'$ePH]?-l3K$Vab
cU1><9/DNgV;)EGBFpCsQ"He2\nkKc:+bG<kDcN<",R]K3stS7<Cu]lS6''/N-oN;FuO1[HH%eN,,oRYI`oggMhG?dO6^*X>"7l!Ljjb<FG&#QSn&B-,2LQp&<ab.<E)K[=&5X$n&Na\C`aPRWo6BZ
(c6_.ZVa;]3?iY#ldFYtcZkdK_q6f*NPog'@QgA#<Q0/a6D_^k2*GG_Gn,ZX6DADaL#,u;W&s6_6sQ@aE_h;Ci<5f'f<@Eso3-nW>%$6q9kihT.r0!$UgETh0Ug+K]dV"J;DOkYU@PU<m=R6ZL%1!C
Np,WSH_[%i#A52BSJm[pKT9mDP6`^s[n)S`XNDlf?E&/&4EHlM.gPoD,P/RSD(]=+AjK?&ijugdro2=eZmM%'_W['-[&*,FfLD<['h?FuE#_</=^9NrNRl_e9Wa7T'LE(^(.W[9nqV)mI`M>LTjb^a
-=Q)PLgi*aq%JU*4Vb)Xd+]HCC2/kn!kfQ1dH-o/9%"JGK+fe[1:KtsRbg?s[`u`5P+V=*-8$T"KFb\//$$d(Vhj(&qqP)HM;1jf4jPY6]5KE"jn2Y,.;_Z7SuJSa#CpV,@JRM\5oL\+e,`[BO/U+U
j`Ygm^grW6._V2DO#@94J6.3Q+@U#/BNjk+,saWaN$7ol3MuZ2)3g3AN)i*h%sB&GDo5MAf=1A6&p,i][X<7XB9*O+bo`^I1rI2^hf<-E$Jm,*CO&XT)2X+alV"USiCK6Qau,6YDYNFB]SJU4@5PD"
a/kb-B;(:XOPei6KbS/tIqoIOdG<Kq!]`C6R&4FuTMl9NoiL7Ol,5phn;3)s[]idq^:mW0ao!.S`8LPqk"3=Zn)S@l5Cm))k<D?t9hetFFApI0TlW@\c!&k/JmeeYQS6u+4Ku8D@`.4$dYm_>,pSC#
Er6&BrTgN]^';2N0@+Bo]Rp$Ji!DQa>@ft<-+!5lWn\rW$F\:r0>)G;BPL0[]'B#Za6]))Y/r&dj!OS7M93aN*a,<#rB<m3lW,BAXH21rdg:C*nk(diCT'IK5^EA&s$*Bl1nc6cOf"N[<?ZujCLkqL
8fG6_0*n>C.Mr;bC/#*l-FZ;GJLaYP6O1f(:@nDaN"/d"g+3c'4ORd:2LjG_$A^)cec>jiEh.$P.ei7UUC&UJrj(a.=@&)2"2@mW?I0MnXtYaF+,Cgkl#jXY(Beu<5]JLFo1lVbQ83p/.2orrY4`8&
Z_QI\G-C$+e''AjYJIo$Hi3cmlFpK)__1&S>sR:X7A$/I/_P)RUSDif>[L\a#M2Ig'Wms2Aa%#PpJ=G[I_5Pp\CCOU7q9YjogL@1*!on28E%n,rfL/2MVJXPldmR@lXD^>l:#MZL'!"Ba&OoNirIIB
<ag<eXMeYNSqraj]T.!k_DI;a^>jUZj/,\oaa/rKmo2'.-KOBYJp#*=CpU8[ErP$g\RJZUoR>EZHO30W=p7iH=YTJkPbF9!\f6t+]DUr_a77.4fC^$EBt4^27peo^b5*l-n)!D\E/e9[rgV_MbsZYZ
^FZc/N$8&`eJ4:;H^8;,6"f*&D@-%dbG'n2#SL:EG<CocfPT?]U5Z4V>p@76jZdPSh4jV(9'Yg`4401n02CGhc(;[-SpRLtC%Gn=Oq)p3mIrR6KsQWe2g6=VbQZ0t;3-aU";eG\E4hRM,7,49i:I1H
OgM7pJ:tn5n5a42=(AR<cI'-N%'N8<`\eB)eU(eXr]b%AFZjW!gR=Y$.?H%RB?*,F0u6:]B->!gY<:qV;mFfbIF#)2WArSBOf7!CT+rUfO8JZ,D_dhgIeDbBPIho$>URsgMg+4F*cllI?+4/%]\gBS
lJPA_92MEb4]gsI5<4K[\+2P[WEfNF^lfQ[$Ub\P>8&Jk-F-pa2hfC8o/h,gY^'A(#_Vq`[J8qOi0aD05$=fOq)LLhiL>rak09^u5*UsGNgu[R)*l8KM=M%kEkK^BDV7@f,m7so]$+eq.H,R!L=PJV
$K6BkGt+l.jcj'k>tnNl__@_:[/<Akm#W#"JSeMpkJaK*<,EZ`Su0%mR5?eQ0$\&FGr\:H`F7RoXjIdT\&n,VK%l-fn&G)fF1@HIEfSR8s"%Pln&PJ-X8gas<I)G#(;hL$U-$[WeA30&AK<<e1[Uod
=5K*sH(Y`pe/ZiN%[:?"1bWXN>Q@&&<q_Rbf>Z&8+42.tpWL/C?0_,F''cq#X5-S;Edp5CdBh@#'HRA^V:K[L/8PD-OGBi\E\]_P1o7sk.MhZRpFu2M,$aE1dq[()5Weih6H8T#YR,tlSF+#Xo(nR^
.GL$2QF-pf=VSq'^QVY#iRe64m-:_iGb$>'9@K!#C/s3:Y*fjQ$(r*LIVW.M<10m>C&Qba'<o32%Q9?n>,8=0WE"'Sd/:NP"%?hngMACEfktB\3`sV+Z7g?9Nu"11U`eQc6;nbbC<m6:,%.da8WH[D
qe%EdGES5FO,Cn_?Rg_H2d*ANWMLJcGii\&>t"[Sm#Y&EfoKXsF]5&)"bD,!R&+5eZcoe=qQ=1aPbC-Jau-59iR\GjX0Z6G.rh3@HIp0L6b8VTBo"Wm?'j^>=4SXh)l3?UZeioY$[7o[k&]_H4em,>
J20DPZ9(<A6gT\OZA(r0)n'.:o""J)rD7dKDk[Hsr:f)Z0Cdd(>+9)(0eT2t$D(nhAL-FFLYi->e]XaC=l-Cs:'E^7F]Juocg"?gYbaiVVF4Ep,g^eV1n;QY,b<F<jeGh%%$0frFhNWP/i,s+GY8VO
a6k00^m3`YT8L<=i7(Oe&Iuq$Jp6q1n.#!Gcg"5PJjiO-_W%M"?,_d(\b^W<4%/a(KGA2qbeS.k34FgH&aI3?\Nn@u=+P.-fY_/*^UH-BM>"6/=E3Son\CO'D(Ugi-;on(o<9p;_gj;M3#5bn#qiX\
6<`=b^YI8T;`D2rL/SQt6fJ)aDECIjR018U2G=bF1:gEWdmPK[:gMfjau^HWYEU(4FA_r!&:bk`[^sf^`RV;RUT.Lp*;ZNF6hU:b6!>h;9&3=1I-=R:_R:^Lo0&o9"JsQES30f;.QD'U3GBQj3f3[E
,\Y2QD`jNNm6,QPC>p(T(uu;.qfUcM`!#dWRs.Z/I4oJ'[T''U%g?"b1C`.)2b6-B$&GsLPS\t=f=KHZ4d*skQn-Tk,8Q,OcbE=U'-kFC"7Dcr/sO$'`Y@2gE"LL(0KIZ<[kSol+Mm;9W/fo*oW0uq
X+aO+(N9+T^\,YH3V5G-J3I>e8oaI;^&m+o3Q\7KUU5/Bl\:%!,b]9Bq#/'W\9GJsZmKIneRKhNS/Y2bGT04.LpTQ6l\&`$H$$6P:k^p(N;Yp8"D=2TLt$jtm[7Dp&!'jOgG"\CN/+R#EI?R9fo!>Q
fp1'1L$oM:#;;`s,*o[ahR;J<]r+iTSPU32&_aJ;^592Sd#.gYMOuiZ+T>HU`@"I98RM59L!-Q5Qj-$LmaIF7!]qONKbupa+Djk,:%@:93_Z<&E&2)>G1isQj'*t0ao;igELFQjUT><5^Xmhf4g+a%
eQd#Q]bqP3^5`=,Ck2]W,VSr04)?%c5"4!l_#L4\J4Crn]?BK7ZeW-n3nh+P'_sn6J%Iqj\QsF9XO/C[=usi]8`hDV,2AO:k;#6l?-b,*(+3=B3"9V+WuH219KqJd0t[%g5)Qnu!ge@Zq0)dOGR*dJ
.<>IZ8hINd.nZe\j-Q4Q3U9T'@P4GB>E;igfu>l*HiLDHh3ib7cX;Thge#$U!6e&A*DLp@W9a6\mRt[Lp_#C]=AZK@F+">U3OHp-KM<oWbg-bnqBOT=KB1SubA>^R^MgYH_MIV^2^1GC<FX0cemC3o
+S^]^D,SK`147%W%j'D51G9Y`,$E[-P!a(5W>B%iab:bo%%%J3#.$-n:_*GBq&+t8\Wn8UK:E#LZc-$!`"0W&NJGT%QKq08'9klS!VlAE\,7)e`B!'VC8)h<()>[,8$I1-14is2^V_jO]GIY<*sk2G
GAAlYSl4uMhBLIe(3(1A^7@0FM8TPW=>&!1-(kW&R;[f5e>RC+V@-:5QiU)8:Xo+Mb#P@@67ud>[CO`MKsYcCbb`N'i4[Fu7D:Q3Z,.FJc?0/c8*Gah]aU.f->SoS`H?PK.a>FTP_-Pff[XT3AUDkY
XB3q3_6e.#&Nn6q]M!+T(Bi<j2;pZo0o(t]a@N9bVlA#s-?cE(abg&?^!VP?jRQ%u#[no\b77ig5-K^"[h)C*^MHI"_Rc_U7uX&g-2pM'8hZ]iXr3N3@$BcV!W5d),Acmb1PY07M61@FO$6`-i-n_i
7Cf"Kd4?Q3HqSBJQXNgK6eDONG"3XlRuFcPAT(hNHMhd)hfNGb;+<nJUC;1O"G]jO"YH=lFii*;20/bFnF)-4@G+^>8&#s6Xsf+3g(9*T%",B$kb!+'VK!`?"BF*L.Wck3nfbX;6dK#!>PJjh@*a*Y
W"&b.i"Z/TZ:^lA!Sq5o6D.<"7X+d4*%@OjcE)N04`U5\5_4nl/A>\C\J;i*E#gJSK3GLN$:4jo++)lp^G7QEDO^7O2[p]a#Y+A,r7>W77V<gj%,Hq+4H-XXFD<:Z@7$AnHpXHi1;eYAqn;pOr?(%A
.#'0loa5!hnNPB\^%8Ge<V1:G@qt0lBLiQq(fa:\fBi=6\!'dm3e^jM9No/S\>Ia-l?Z5gYm?Z8LmYRmr'kNP_HM<QJ;R=bgsDd8j=lmnI;fj'n>/M@>Tdn,kltsA.^>A`HNE):qr@<HVM&bq@M^OC
9Om\\-WBDL?M2o=B+tH-Mj=PJ$4k\ip,(p[*UD2&87U4<\rb"VM7l/XoFF%V0_M6_1B<;>^:d:`ae)=1W49mI3,sN&>'WXMOoTr%rK.'!#3AH6ZCRo7F#UCP@>]c[)]&TGZ@Z*_N(6bX'oH0-7ub?j
g7O0KF4qr.5)II9VbA9CXOD.T]aift.k;VdB`d@Rji0uK3i.G>_9Y03G1?6"chtq\:o%%YcN23.(i"#Tq,qkma6OjGl2ttjOmS,Qa?<8(o9jX-JdU^Aml)DN'8BIB39g[JSVR:J8(O=o-G4VLL(2I9
/pel007q)>4FoL?Z4'fO-RS/.-nMgq*c/rs*XF)m$(*e.GR=aGQeCU<Vsdt_L?HQV\EsfFqaHbP?sYJ!SE&$"d1]uDpcLY&6,hfb*(*N]=/pkR'bn'dI$5<BIV_3(2BQPO5'?NR1Al2+io$\9j>S:+
'an-)p6glP:-3anb.;]Z>K\cc$Ed'Y&[`0?G-:o(:'5gR,c3H3T&;9FAg-o8oH/`;fSmQ*/`"VuInt)d&P!aX1ocDaP,MI!2PYY=AiO9#"jCr!:i^s>&g5RZRiWnLBgZiR^n*e[<f+n&Ai[e-G$npg
"O3ru@f0jHA+&u#0Y`J"WbTZSFjq!/GIG!6'>:4o\Q$GFl&FV5Hu2Wm'Fc?#@or0c<cY;BDnd<alhdOn5!?$Ol9^Xq>6dMY6R"/<!+NMOe]t-E_J])mj1;5so:=dAIr_@eX7q`@iS1cHZ8n$<5<2AZ
hD<7Wp]p+jiQhHd!Nc:-ES^;Pd@L4dbfB74Hb,TKT@:RZSGM]^:[hA7q&f<'rgPJfhk!D?ot]h'27S`%::?.%h2VG,%!n_dWhfHKS>O,Hr;F_`JbmL7Y&7Wh2[2aWHfZTg)cd*C]/,RTS4Oi!WWX>$
Q_+$L90",[8)nA0E$TtM`700Y3KDKi"8Q(=J/XK.k9i!USR2ge^#$rR++OLXot%uIHFnG*a5@;Zf,86H?dJ=?]l0(0a$,H()RintT'$ILX;L<_I93V8:PMfQIY?9S'MFqGB_\&(7qnij9D;B>_oWOX
&q)k;0S58O)`8RH^aEjV?@5hG:r_B4iH)#;^`g`+7Zr?`H?Xt9j>AOc,a_UtKc:'>,sLEJ\P4$:?*;Qs\g#=k,cGJ,qhf0!++.?V5C;o_]pF0k.4;s=+8Lo4FEHD"bJ$uB5NCdMFo&nnQk)[]`JQZQ
CK.)hFRO=TIp08^9.qImTiH;6PY%kM#Qm@E)gJeapbf\8@hQtdFKUOKCjU1ECuHT&2KtOs6Zuj@X#F:-k-jo1T]I-"c#6psp;,L7E&.)2-ljWKl;ib6,ES@A)k%+$5a8689<W(-m*<.YTLat!U2X,]
lamrr8J^BDf]9Xa5S&"cf/9*Q]eTl9d?G+_BZEStYLu-V/((5(/JXRlDe@t0Ao6<*5k:r*UMd:,i\(rnI)Z#t"1[<P%A7k.#EJ6m&Z)N88Y1g>ASFB-oHUR"ic<f]2-PsOGE,sq)nc&Ogbu/YT#&P/
hU=;%@#LcN(.EPl-H`C)!l`:/W,K(V:>6:AT)W_7ZcoB"@RESJ4$!G.,,6S-QCA0i]j++1M5]Ri)0to.b;cW1oM!t?$dND0#qq=CZ)K5CfCbOg/>@h(ZV]7ZCsl\[^M=dQ@7]*1i5I^K:ggsD[NM`d
bQ''FFL6i5pgkD3-4dedklR_kRjUK%0:;"9BYJVk<Ki_8/=>IL:lr7OA'\AVhnJh$oA7;@bq3X7qSm+K`r)>;=Oh^n>Lci^j]4)aa=^[3S5b'n!ja\U=kC?)MAbD8Ct'U>Zs1Si?N%-pab/qI2(rAm
fJGLn8WTCLEXk[=MUP(GR><5lOD_m.k6Ik3UIbZYY/mYqLk626.:K-r"#4MGB>>WS;g12_(sVp#lJZG`YV\P(4CSMK,S@DI)mLZ+nf9^[ZDn/O,$&U+o^Zh^B.qVn5FqN$ZbB2s6nP[*:_emLF:I0&
+^!c0-'JZR`;LuMQ_PMG4hER2M?*d+K7=A!)Vkmuqcp6i:]HS'f<LA!/J1r*Fr/HVPV"Z:8nD,eqG:ZCGmuQ.&k;d%\j:tFd=Kc;fuiSo0aIuM$'gE\J<oAtg&SCq,<QS9cD]GmBhF#5;m\fffmE`K
RFJ\r09YG@:5nCu&(*'#"^^fI(g8<UdLN2c76p53W)N\mI$0JRhhR//LJ1Ou3qZW-Xe<[UXt<k).rq-e*g5((SW><BX-7g*:>E2Er/3EE[KtNeJnrq"".RoQ8XoLm+V&R&m)5-aJJ(3'$glqYlH),E
1S8+r)O]<hAuf)mn/AJL5ZST$<_S8kc<d0f6,W7IBitfF)2Vi6>H=4<"?0&#(,dQbi%l]HULRuq@+AN9OCERP>T"g&KHCf"G(um*kcebc_&G9X1cDD)\['#`7_7CQ)!$b*71'MHg:kqHF(S6Sn7;$u
/QRZ>s$\dFJOrn<VcZAa:gfWZnl3M'_I_"[Mdnu!!0K;sYF^GK/&"F)S"'OS_-a-2CM*1)17_,2m%15X_+@p9-l^VpmH!#MH/Q2WI1D!/12/gYVq4D3#[`Uf.ALoZ<e"gFJR0I.+^j]&6oM"Z<Lm=G
8UBQY0RQ[./9T'%,hM69:@IG>CiiZog@?`b1(%oTfs@M>V>=`rjn7,>du;T%%Eu?7^G"9S?pPq5i?]VtU,;Zm-Mjm)mq$4,R>LE;[=?NF9McUHm!Mb/Qcmilk1F6i0XX-Q(d69Q=55Sr+H1:%5Ud5>
\&&'W3ONN_Q>M`phr4Th.+bkg*(j<[BM)B!^)A0l9s1>V;f#@l$!)mu&b-0-DHBaPNU#c7d6$>V>-a=R]'B5#$WibLqBeJYk6DFWD98B$87*H@&o3)8,#)D$+0?R.I*/HtjO*fu*MXd)Il!k^YVHgu
)=ileaRI2ibdO+m$fr:@!oub=Mf'CL@FR1Qk_#n3BRa)1B<@G"hC7=q/b2<M.Yl!MI3R^o]$?_$=[^K&fVXKde8]$,@05$2d]G<cLi,+LC[Q`WU\\aho$K1E38'@/<SNoIR8KhP&>`@['A'6*k_3=p
r&mq??*hg:e-%F*O$Jk+cY]$8C.X(eop4#V043W&!\?oVfOdf7[)Linii!N/#M*L44`Aa!Z@T$N['0WBR<aoYZIamTWLec%Bu[C=&708LkWRF:)^K61Onn+sjjqb9q/Y>XQ0A=6225)X)p\U24k814
*WPdDm-Wa)6$DF4i$s]A<\.c'P(]34UhbbN$C[L3HgNg@5+:=+-3nt0h)n"!JVs:N9'QrNCO@0#F6rpWOqDK@o)?JbBKNI>X_N=;=H9*iIAaa3=M>)i<KJc_F3BI,bmCi*3,CWGBd)@=/euBCo`QU&
0>C&_i!7A*ddi1"mA&!4Bc'OKT5%S7FJqSn(JYX\S4sUIaEh.iO0EXB(8;#:]IB^ZM&?)N:aXsmctGm\2MMC6Jf\MPSm7:(?+A;H3Mo"\*pc?Q%bDW"$JqM4=E.q"W7$t!V"O<0<FtW/Wrl7hpWn0_
`;)mF;Z2:b*?L\uO^]!t9H$[d)a4Z=I)P.^;QGEunn.E[P.Dsu-//N7(&A-@k(,XQ$^0%3Tl'UXFE#B^$]7rT'H[IY$<i+<HE*_7r4"tfksmm!.kXS;Vq:T=7[6!L8$d.k#qsdK/9:^Z4SlnPU-9:9
-N6?>o?p"%oTaZd["/i,OX.4YbE_L'qTRuQA8tsU,^jbNqGf8h,Dl4M1.4A!*c)&TUaJJdC'8s$>qn<d27c`R=qLm[rfO#]g#Hs8SjR!<hLO:(D9n.'%!+esL]2nS%D*t=D5e>,(>VIDW>e,5OClm-
-"ar;,LJh].,h_kT2<UGMkY*u+-fTQYfQc,ebu4=#@Q`!ZAWft"T$19jF>H`.'G+$$r7\#&'ks<@U_jCn;G_nBLPO'G%b8P^^oD4S^Ni?ebuIE?Gr.^Z0^LnplV!QUQV83Be>Bcc^fbSiA-"H^CRIL
HiOV*`!*"^gI`;IWSncjn0^*WWjb.I/rmi_Wt/i>SbKN4btoJ+8d0L_o/u/\Q?3BU"^bgq`YlNmHJL:dZ$<)56%a\l*(Z@NeRN]3l:#=2d1\,XBD@6(;L-_/"oWB9p7!0*1AS=lSf:A%*Fj>`!U&P1
CB)ZK*3crCV//!?:[4F_#i@&4[fMi[bLY*,f^'Ec-X2l($7SfTclUO9o7q"W:6TUp+0j1'JCAWGlY=@b\Igt@ZIe;DDB1M21Ag57-=iW6BSVG?f5kJK^EeU2q]rkAmuNQ2Z7dO<"D9gZ78G5Ws+]F4
"MeI-2^0rV_KgJaT9\&)Tllk2OP\7]FeR3fBC=#fZTjF1>Oq!Wm6KD'i,DT&Z.^K$l;n^HkMgBCA00ROf1-rT?-PlgR,%'t^;6"(f*(GL;g<9A6S=6oBb\"FWoJIFAWAQEdP$GQok;CM.+_qjoWC&A
-fV(ZAPUq5;am)k[]68J?ZeU0jHHL5[$Dc;FDe+9%qF3'(Nc>VW+1,^QP@AAg3/iY3^79`d#*uhQ86Y;S5.uFm2tPc<1fZ)[dEHmFO&SM8pVLZaGQmQ&SX.J;*G!UI@Uc&Y8/G"0)p6<%7fO'4"^Tr
\NV'^4C4E,f=Ic?&W$`?.Z$Y,jhb*+*G*u;Jp`O,:+#tYlN//%7h)BS**a'CNf'U+nLe/"fu)'ooAjD[Y'r/=2I72IL]qY:NhTE9W!Mepcc!>S`Y#HRj#@R7McER=27_W/O':OsP.%5U8NK2&H[G>l
^L-:=2_-N6fq8Vl-dZQ/MH*pcIcYACi>V\;LuD+&=t$]][!J?##J:=qOYWoo*0cs(jc(-"DDdC#\asb<N`P70%519oV_'ppck,_sE-\CakIUYhbj*a/$T%`G6ico+hRGg:Nm%\9ETfS<s3`g]kSfGq
h/K,]ULJnKjm&>kr2h;i]GTV1dWF&8-6,,,70W/s[h=(OX_t:@AT7[XqgK.GI=7h^<'d)!5E@'t4Pcqm%`;Be4>8%HaNhd_>@J0.Lm.ZYkhr"TKVCkrc4P_U#j04WjH.IqROZ2E7Wq3=XrFpfHo*^$
bFtG?"TNc3chJkckP@%*3-mV/1]q$CHso'?X?(@>']6(:T^B%3HD6O(&hZN.nH3^W7U\&U(2C;N`b77]:e)aU,1t!TS`k4_j@s1^26%uiUZ&RRi`g-:M+0of.1)I47GXn/K1'm*&Ch@YY7P"bTi5iX
Whfs*Lg>gq8jr[JP78,b\>Y)%.@_K9/3+(JLq"SkT'$=eZ\#[u4<S^L.)*YDZa8j`[Tn^)"`h-:Co;qYlCtUJAYDXJ3n)NmpS)mSZD,+tXM]:6?H<LhcK[a!Tn9ccQ;XQP=U5Y_J?]Zp&gGCq5T,S.
@WpOXY.]6-ik$<\*Fjag*1>i*5Si`_<U_\Y[Vfb9ef&uDVfVN&h(H,LRdbP_ZlN$i1mRb2INn)s?>-(uYb$)#:ggFbZ.E@K@Y3UF_t<J>QsTjrD<IW<@KW2Ihku6[JG2t>q>8-\G>GcbFuN+Sf/L_Q
9,FE$#):Om%Sq6nOBg<AP=EY9R=W`9pOGIT<kd/Pdc1\2j;M2q+eb!PY,e%a+,6\$X$7Y$1-14cZ9C&_9&4@lMipc`L60SRH2rf1Sc:>u3EcKDdL][C::tXHeH/H.4>A+A9oZPrl\u^=im7M;&Vf,>
MS&01;Fj^[Ku/)G2\hHQ9Q3T$P4Y^*4Mo[eW*X6A0iKcBa#nALSV&0*Fs^IT:)u;Pg^->a!J^-],]Xhq+P2;&ch,"5kB(\-X5H;c=?Es@5.H+f)/K^*s$1FZ!Q$+2+^*9-.TB&8'ms@g$)UYS7+8VY
)D8ETC!\YQE5n:9je2>"QtGFE0g\-.R:mT`FYTV'J5u-U0n;DC1'G^RSA9n;rqt[A)%d*?'bKY7!9i8SWkpQbTb]t-R8hU#9D;0MruAuQd`goXWM[-s2a(,u9i=)O8F7p$m/91JY;1,QcehS(C46:%
?a9S+R*ce)%c=nFY=Z>uHUEBC4[W9D_WTVNTn<A[hpn)L@.n@o)&`;fB@/I9p1GfmO]^p:-Tt]UU>P`<%qYOTQ$CT'J]<)Vp+qr`))hG8VOsT:A04e8s$Y(Y!:N+H9"p1_StU@=2eV)LChdHHm>EuY
->,W=CMAm&LB<eiTD^\`)\du_ma'4X#\@X')36JicrGQDUCK=P*aCB4as!3=0iTJAK]-o\,o:!`4GK<)`.:mdVn;1d:J'6AJ#!>tbq,'\:5W!#c9_L<iQ2E$@Lgd&bA!!DP+5,aipQ^CQN-UdW:Sq"
$k1b1hP\MH<NC(M(kTXsdYZCZ&Xe\^Wb+Lo6nWQB0Of(6Nb?2ZVc5QjU-l41Z'<RpomMe#8Y6mRP>2KR,iYem85i2+/scF-6B7mKPnM3!8AnFgFm4+m`Uk%7M"AY;"W5L4nbY7)SB!L3/3qNd%F55#
I)`@%,'Pea3[2_$i$Y*^eNjId,38r]a<*3`Y>a[#bHGK(VlHk\O+iE)+GX4sB/1+rj?`EEm,\JhMX]6cj)l"#,#hPIPL?2CJ\3?5![M*h^cm?#'Zm,T^]C1/Q5W3[r[(9;<&^H4Sq;YD8:3SYPq0&'
qM?rWeat$GkN'$d'-6bD"R4nNi2odXRAI=P;oqY-e`tUQ2h.[nHD*1o_GhP)F`;>hC[C7JV8s_0;2PCL*NfF45thJLZOD]Kb!8')aBY"2%O//F!8t!T+IO/\@^u]:PA:^@\aW+J0lD4WYZOC39cV0h
+R#8X.9D/QBS4V!6L+uFqTA_RWAEOVVN!e/XT\oB20V!.QskJ--s1\*#ZM=Rmat%*=T4+hiNVnA2bC8VR1%NtD,U9`nr#W7'`'Kj%d'sJ+t"%:`Z\!3Bt8-ms.2FcoQL!G[s``QjFAb`T`ZpG7/pTI
`Hh3]S,[j7bh>hu+&V[jJV+ku[.F;"C%fKEJ4Ar))HFs=^3o5`eT_O,L%.LSphXo2Y/g""'kN[$=<@??,8?-C>A+?!Y,JDNa3*&D-<2Q\ZLC<S#&;;d)$F,0kp0qp/j)9td5rKhh_E:(8/ApMhS:kS
ZM=Sp69eQ28W_-ZjlH_OR1XRXO@D2i,Om0V4Wj%\[^N[ESL3Og0A*02AStlT>#a,OR,#FTZ^*ci7_jS(YGG*K,-\i>C\eW5\";KKp?RKMLT<9;:STZp.'(0e8`FS]gD^Nf^C>OsO2Z@o7d.NJr\i<9
TWqX*SDJG#U)n/$S*Q,P?,k!`HLNEaf)i19S[AK9b11B&RDO5$:[LDc=&?Wq3n2;hOW4B0q%fNbP?tJ[`u!N5mLSq^,PqL/s#[j'S>O#'46o16s8K6kb!0<XcI^A;J9Cg%^jnU%E"4ecm@_[;"s6F]
Uc"S/m,KCYrLW`^JfVVha!J;91VMKhMsOr-L>f2)70b,s6iYd_PhKi4\Bgf1CgDP!l*qX=R%U?mMK_cl_R<OghklTEpqh9Nm#&1B:Nk'gpM)4nn:gC%d1n+pTBolmlc9eXWtU^4-[\rBdT<&S=.Z(e
&qs,VHklH-&g'U$MC%9T'Chk3M=VCo//l@QU')K07PM1r6,h7aN3,`LZ[;ms.h`UK)o:%("==!ZR?:8jZtk7>Ka;_2-!6:)e;0(>:HU2[^SRd]mDn#gF&pde[4soAs"-1iK3lTgCgF\5$K*]UAp9Hq
'0F1BjK7F4"%FIm*FhPBG+O/_S!EN1DmNF_k4AQ]RL<t(29UJU_&'c?\poEt59<J3io1j/!6sk=)cl.L3]pVQ4(6@XPLZM^qMj17'0*N=Ws5-bn&;K""#-S:M/B\oH9:D#`N&loomNPF&4q>^E6aB]
qA3l_"6WbcF`nuN5;!]If/GW]RIBKSn8&^'4]8RL=?(Y7:`^)9\Ni^,rPQMD:u'h7lfRfjAOeWhJE=J2Q^ig3GG49?MlVJHWoG=AU@Y.pT=?8]^>RSVl2=7&N@Xfhc"_;*R\)!u?U.BC_n<7r:@9k[
)NZ^$'D;:P*l.T6:d$"E0@/eON[q?ZhhAC$%8-\\g9!]%M5-8&V?3ms\2cG-g^*YRoQ,O]?$#""<>_>)V'd`&*I,O"-g>dEo&<a8GZeC1-$ohZ?<peSd-#sH-@F(bf?bMB<3BJ);%/(e)4(klo_km-
X'p)KnF+Ad.`G*s0O'?K8pdai;_p"@k1WEB#.@K%PR^=@7rM#LTmus9Co'[T2I3OF/F20$VKo-Ue9a*F:Wn`e\,S<+Y"m;'U]5W[dC*DC)_S*(DBC,gJ)T+K*fNPZ+(JQu&)2=*a_UsKiH8]i?Mai"
E;`KB5'qd]RAH7ZGLnLVmtF]F<1o(KbQ!(+p"`Z#[+&h>e@#"H/hN8:Bc$#KRbP]\9gr@S]Hurf'r"U7T!dXN^pLQs_c0^&]d?o2'k1cX2!_;k#3qAN-*4/XfU8W)<7qPGlE8cd`Wh^@1tla,7<e")
D(.8/P;/PCOB(%uPEq@i5It,rlPYQsr"?0S<7Ln2+AmPI[m$RjN[(t[!(T)J]Z@)P.8GC2kVBra](f8bj(htA2X8=u=T?PQYg2di4m4(0Z]28fgORYdY:23aPh.5QZ13a@l]8BKj\_]Jc-@b,YM<hP
7$dQ^d-4=Qico;r^&*K]4D=%T9E'88e]A",ApJT;>/+KDkM`#OjX@>tqr7QqN]?"`/`D/a5^p0AqY/BiMH'sI9%Vo'S3"ro3c7k(a0GdHa%kMjAB^e40liQaKVMt<.-4SZQ>YTS_k;@dhi+Jh-nY_G
>X92cU+(JY>*7*aT`U,ibCr9dlcl!KnS6&mD'fQiIt=RKf.4@S&%Z(A]GpV5+p[5KUiQDQa`^%TT`5062<0:H])+9?fEOO>YR9k97<KBV"sU";gN6qQ&3t96oPA4#X8Y=+GRfbc7t@`ud!.5s)YW%;
^WlRMZi&ru)>)@\:n_>h!OT)o`Y]Fg"d+s0g[`/<G'N,>8[:IAm;-t]N*Gk=YuZg;J+Z$nA6jcc<ro4:^';HZB2/mjF5NJ>.krk0G]&I[ETd-rQ//;=9Vk_/3%X2^KIDuo!RUDV\8fp,eeOo3enh(>
W"K<&kJbl:`9D[_r"X@dS+11nM3QA&UKW716/@7F75m'UA+TVs?#G^)>8'_rrfFYrDN"40qfODPZ0s'E4"1P?8d:oDGNdj3fu[)LF8Uq4`=#.p>O[TcRELqRqNOG)7$BLoL0*cuVt)sd[S(+BkO;2Z
S0QAZJSeC?[+*m^lb7h=?FVj7W^=Rg)m>:Bfk`3E7mH8iqh2/T;#%P(\_QR,(e<b.#MW#^nbDVoHa<>Ps0Wu-!<<*"
~~~

</details>
