# Tessera Job 3 R3 — Independent review of the frozen commit

Repo: https://github.com/khaed1/Tessera
Review target: branch `feature/job3-persistence` @ `cd1c0915fc4705379761d9e5e1984fb41fa32830` (tree `9ca1be6c7976308dd831571344dd28d816995e37`, parent `34bfc5c`). Confirm both first. Reference: `feature/job3-r2-reviewed` @ `b3e7a69` (the previously reviewed R2); `git diff b3e7a69 cd1c091` is the R3 change.
Background: Job 3 R2 report, https://github.com/Identity-md/research/blob/main/jobs/41efb3fa-3abe-4f03-a428-135dd3d0d8b5/files/artifacts/goal/writeup/report.md

This is a review, not an implementation round. Reviewers must have written none of R3.

Already reproduced by the owner; do not spend effort repeating as evidence: `TESSERA_STRICT_RUNTIME=1 npm run check` 1066/1066; `npm run test:postgres` 42/42 on PostgreSQL 16.15, 17.12 and 18.7; `pg_terminate_backend` on a leased connection (idle in transaction and during a query) rejects with 57P01 and the next transaction succeeds, where R2 exits the process.

Review, with evidence for each claim:
1. PostgreSQL connection loss in `src/persistence/pg-client.ts`: idle-in-transaction timeout, termination during a query, server restart, loss at COMMIT and ROLLBACK, pool reuse after a discarded connection, listener cleanup, SQLSTATE propagation to the store's retry and `unavailable` paths.
2. Real PostgreSQL integration and concurrency: whether `test/postgres/*` actually exercises lock waits, snapshot reads beside a writer and serialization retries, and whether any interleaving can lose an update or publish a partial operation.
3. The validated write path (`validation.ts`, `operations.ts`): every Job 2 rejection kind against stored data, `maxValidationRecords`, the work budget, and that rejected writes leave no rows or events.
4. Regression risk from the new check order (limits and budget, then conflicts, then other validation issues): replay, idempotency, error codes and anything callers of R2 relied on.
5. Any other High or Medium finding.

Known limits, out of scope (note only if worse than documented): Medium-1 (4096-revision subjects), Low-4 (lineage writes scan the store under the writer lock), M2, M3.

Delivery (deliver files only):
- A review report: verdict per area 1–5, findings ranked Critical/High/Medium/Low with file:line, reproduction and smallest suggested fix, and which PostgreSQL version, if any, each probe ran on.
- No new commit; a proposed fix may be attached as a separate diff, not applied.
- Do not push, open a PR or merge on `khaed1/Tessera`.
