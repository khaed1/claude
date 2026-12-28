# Job 6.1 — repair round 2 (`d5031c2`)

Commit `d5031c29cda0aede4af7bda4126ade1343884744`, tree `428124c`, parent `041155b`; 98 files +17,592/−134.
Round-2 branches: governance `6bc1bda` (F1/F3/F7/F8), records `78a5adb` (F2/F4/F5), holdpriv `ae599fc` (F6/F10/F13a, F9 measured), integration incl. recusal check on held requests `e5ce754`; squashed.
Release: bundle and patch both rebuild tree `428124c` in a fresh clone; fsck clean; 0 trailers (`release-SHA256SUMS`).
Strict check one run: **2459/2459**. PostgreSQL 16.15 / 17.12 / 18.7: **326/326** each, one run each.
Failing-first evidence in `fix-evidence/` (r4 suites: 65/67 fail on 9756a89; the 2 passes are a positive control). F9 measurements in `f9/RESULTS.md`.

## Independent review 2 (a different non-author agent): HOLD
F1 fixed (probed cases), F2 F3 F4 F5 F8 F10 fixed, F6 fixed in code, F7 partly, F9 measured, F11/F12/F13 unchanged (documented limits).

| # | Sev | Finding |
|---|---|---|
| N1 | High | A recused curator can admit the same package to Core via a new candidate pinning the same intake with a re-worded unresolved subject; also alone (curator submits directly). Grouping keys on modelId / exact description, not intake. Needs owner ruling. |
| N2 | Low | A held withdrawal can close the wrong held duplicate of the same candidate revision. |
| N3 | Low | Submitter's grant is not rechecked at publishHeld (expired grant published). |
| N4 | Low | Held submissions unbounded and scanned in full (20k: ~200 ms). |
| N5 | Low/Info | Held request can squat an operation reference later used by intake. |
| N6 | Low | Residual F6 channel: sealed-matching text never becomes published; observable if curators publish routinely. Policy, not code; needs owner acknowledgement and a docs line. |
| N7 | Info | Held submissions lost on restore; restore unauthenticated; curator handling private; sealed and public gaps share one policy clause; subject grouping can over-bind. |

Probes and outputs: `review2-probes/`.
