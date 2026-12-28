# Job 6.1 repair round — commit `9756a89` (tree `5de49de`, parent `041155b`)

Repairs of the nine defects D1–D9 left open on imd's candidate `543666c` (Job 6.1 report, job `0392493e`).
Four fix branches (privacy D2–D4, decisions D1/D7, ledger D6, surface D5/D8/D9), each writing failing tests
first (`fix-evidence/*-before.txt`) and then fixing (`*-after.txt`); merged and squashed into one commit.

## Release evidence
- Bundle and patch (`release-SHA256SUMS`) each rebuild tree `5de49de` in a fresh repository; fsck clean; author and
  committer `IdentityMD contributor`, no trailers.
- Strict check on the merged tree, one uninterrupted run: exit 0, **2386/2386** (`strict-check-9756a89.log`).
- `npm run test:postgres` on the commit, one uninterrupted run each: PostgreSQL 16.15 **290/290**, 17.12 **290/290**,
  18.7 **290/290**.

## Independent review (an agent that wrote none of the code or repairs; read Contract 3 §28–45 in full)
Verdict: **HOLD**. Probes in `review-probes/`.

| Defect | Status |
|---|---|
| D1 | Partly fixed (the reported case is fixed; F1, F7, F8 remain) |
| D2, D3, D4 | Fixed in prose fields; literal-check limits remain (F10–F12) |
| D5, D6, D7, D8, D9 | Fixed |

New or remaining findings:
- **F1 High** — a recused curator can still record reviews and recusals; a mutual recusal lets an undesignated curator decide.
- **F2 High** — a sealed coverage gap is never shown as incomplete on the public Core record, even after the seal is released.
- F3 Medium — a submitter can withdraw after a curator's final decision.
- F4 Medium — superseded or declined Core records still read as current; `earlier-record`/`replaces` links never written.
- F5 Medium — a package rejected at intake can be admitted to Core (needs an owner ruling).
- F6 Medium — the store-wide sealed-text check is a yes/no oracle for any `admission.submit` holder.
- F7 Medium — a recusal binds only one candidate ID, not other candidates for the same subject.
- F8 Medium — any curator can recuse a peer and name themselves replacement, with no governance record (needs a ruling).
- F9 Medium — every write and every public view rescans the ledger and all seals (linear; not measured on PostgreSQL).
- F10 Low — a timestamp-shaped sealed detail can be published in an author-chosen time field (`decidedAt`).
- F11 Low — the literal check over-matches short sealed details.
- F12 Low/Info — documented literal-check limits (5-word excerpt, paraphrase, split text).
- F13 Info — read rows not narrowed per admission type; `exports` map is a breaking change for deep importers;
  restored history is unauthenticated; cross-collection determinations do not affect Core (consistent with the brief).
