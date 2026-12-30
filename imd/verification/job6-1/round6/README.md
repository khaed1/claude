# Job 6.1 — repair round 6 (`f5574c7`)

Commit `f5574c7795c591e91ea7c056d277b71c5127e7d8`, tree `861a9e30d71af9288dcd5063763c2949ae0beebc`, parent `041155b`; 121 files +24,160/−136. Fixes the IMD Job 6.3 findings (`imd/verification/job6-3/imd-report.md`). The owner assessed RP-1–RP-6 and RMA as not covered by any accepted limit. CC-8 stays deferred.

Three fix branches on `1ab6b93`, each with a regression suite that fails first on unchanged `1ab6b93` (controls excepted), then merged and squashed:

| Branch | Findings | New suite before → after |
|---|---|---|
| `r6-recusal` `9d863aa` | RL-3-R (with R2, R3): replacement resolved per original recusal | r8-recusal 22/50 → 50/50; IMD rl3 85/6 → 91/0 |
| `r6-policy-held` `9d24ff2` | POL-1, COLL-1, CF-1, export Info note | r8-policy-held 14/45 → 45/45 |
| `r6-replay` `b84661b` | RP-1–RP-6 (restore runs the live checks), RMA (Registry needs an assessment basis) | r8-replay 4/32 → 32/32 |

Integration (`r6-int`):
- The only conflict was in test registrations.
- One flagged gap, a review recorder not checked for recusal on restore, turned out to be already enforced (`recusalEntriesAllowed`). A control test was added.

Changed existing tests:
- r7-held HO-1, which had asserted the COLL-1 defect.
- RMA fixtures storing a Registry assessment: fixtures, outcomes, r4-records, r7-time, r7-recusal, r7-curation.

Results on `f5574c7`:
- Every admission test file plus docs, run one at a time on the merged tree: **856/856**.
- Strict check, one run: **2822/2822**.
- PostgreSQL 16.15, 17.12 and 18.7: **506/506** each.

Release in `release/`:
- The bundle and the patch both rebuild tree `861a9e3` in a fresh clone.
- fsck is clean, and the commit has no trailers.

Evidence is in `fix-evidence/`. Re-review: IMD (Job 6.4 brief).
