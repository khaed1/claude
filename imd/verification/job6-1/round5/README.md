# Job 6.1 — repair round 5 (`1ab6b93`)

Commit `1ab6b934103afcc72d7fd3659e297084303b39df`, tree `fe8ecf46fa41e948857c000b0c329bb316d879ca`, parent `041155b`; 114 files +21,936/−136. Fixes the IMD Job 6.2 findings (`imd/verification/job6-2/imd-report.md`). CC-8 is deferred to the owner and untouched; RL-1/RL-2 stay accepted limits.

Four fix branches on `1bf63b5`, each with a regression suite that fails first on unchanged `1bf63b5` (controls excepted), then merged and squashed:

| Branch | Findings | New suite before → after |
|---|---|---|
| `r5-time` `c0c4015` | CC-1, CAL-1, RR-1, RR-2, HR-1, HR-2 | r7-time 6/38 → 38/38 |
| `r5-recusal` `b4213c1` | CC-2, RC-1, RC-2, RL-3 | r7-recusal 8/40 → 40/40 |
| `r5-held` `021c5e4` | RO-1, HO-1, HO-2, HO-3, HO-4 | r7-held 4/33 → 33/33 |
| `r5-curation` `bcc2e17` | CC-3, CC-4, CC-6, CC-7, CC-9, CC-10, CC-11, AV-1, EF-4 | r7-curation 6/35 → 35/35 |

Integration (`r5-int`):
- The r7-recusal fixtures now publish a completeness assessment, so their Core decisions meet CC-4. Before this, 14 tests failed on the merged tree.
- A held candidate is also related by the model its named version and release belong to. Before this, a curator recused on M1 could still list a held V1 declared as M2/V1. New test: 0/2 → 2/2. The reviewer-scenario test now expects `denied` for the recused steward.

Changed existing tests (documented in each branch report):
- The archive fixture's actor attribution (RR-2).
- The CC-4 completeness basis in fixtures, r2-privacy and r6-recusal.
- One CC-7 expectation, and the empty-store `asOf` in views (CC-11).

Results on `1ab6b93`:
- Admission plus docs tests: 713 run on the merged tree, 709 passed. The 4 failures were the reviewer-scenario test on memory and PGlite, in both outcomes, now expecting `denied`. Re-run after that change, r7-recusal passed 42/42.
- Strict check, one run: **2679/2679**.
- PostgreSQL 16.15, 17.12 and 18.7: **435/435** each.

Release in `release/`:
- The bundle and the patch both rebuild tree `fe8ecf4` in a fresh clone.
- fsck is clean, and the commit has no trailers.

Known limits written down by the fixers:
- A store that already holds a row the new rules refuse still reads, but its export will not restore.
- `asOf` on read views is still parsed with `Date.parse`.
- HO-1: a request under another actor's held reference is answered `received` and dropped.
- HR-1 inherits the F11/F12 short-seal overmatch.

Evidence is in `fix-evidence/`: before and after runs plus probes for each branch, and the integration runs `int-*`.
Re-review: IMD (Job 6.3 brief).
