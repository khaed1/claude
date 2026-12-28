# Job 6.1 — repair round 3 (`f9760cf`)

Commit `f9760cfcd9b98e7691cced70313a7ea17b3bae06`, tree `036c955`, parent `041155b`; 102 files +18,428/−134.
Branches: `r3-recusal` `28fcfe5` (N1: recusal also by pinned intake and by package content identity; recused curator cannot submit/reassess), `r3-held` `c993906` (N2, N3, N5; N4 and N6 docs); merged and squashed.
Failing first: r5 recusal 14/14 and r5 held 14/14 fail on d5031c2; pass after. Admission tests 518/518.
Release: bundle and patch rebuild tree `036c955` in a fresh clone; fsck clean; 0 trailers.
Strict check one run **2487/2487**; PostgreSQL 16.15 / 17.12 / 18.7 **340/340** each.

## Independent review 3 (a third, different non-author agent): HOLD
F1–F6, F8, F10, N2, N3, N5 fixed; F7 and N1 partly (R3-1); F9, F11–F13, N4, N6, N7 accepted limits.

| # | Sev | Finding |
|---|---|---|
| R3-1 | High | Content identity includes file paths: same bytes re-uploaded with a renamed file, moved under a directory, upper-cased paths, an extra or duplicated file, or one small file dropped are not bound; the recused curator admits them. Needs owner ruling on what "the same package" means. |
| R3-2 | Medium | Grouping is transitive and permanent: one bridging candidate merges an unrelated package into a recusal group and freezes decisions on it. Needs owner ruling. |
| R3-3 | Info | A recused curator can withdraw their own earlier candidate in the group. |
| R3-4 | Info | After restore a retry of a published held request answers `succeeded(replayed)` instead of `received` (with N7). |

Probes and outputs: `review3-probes/`.
