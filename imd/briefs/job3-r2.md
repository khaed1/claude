# Tessera Job 3 R2 — Validated writes, real PostgreSQL, review, package

Repo: https://github.com/khaed1/Tessera
Base: branch `feature/job3-persistence` @ `34bfc5c81cf56fcc99a0508f33a87253b84b21ee` (tree `f72df76`, parent `main` @ `f330093`). Confirm both SHAs first.
Read `src/persistence/`, `docs/persistence/` and the Job 3 report (https://github.com/Identity-md/research/blob/main/jobs/149378a9-573a-4381-99d7-605baa5c96e0/files/artifacts/goal/writeup/report.md), findings M1–M4.

Fix only these:
1. M4, validated writes. The write path must run Job 2's `validateRecordSet` on the records being written plus the stored records they reference, read in the same transaction, so dangling references, wrong kinds and cycles against stored data are rejected. Apply `checkValidationRecords` and the work-step limit first. Over a limit or budget, or any validation issue: `invalid`, nothing written, no history event. Do not change Job 2 semantics. Test acceptance, each rejection kind, the exact limit boundaries and that rejected writes leave no rows, on both adapters.
2. M1, real PostgreSQL. A `SqlClient` built on node-postgres (`pg`), vendored offline in `vendor/npm` with checked integrity; justify its packages. One connection per transaction, pool closed on `close()`. A separate script, `npm run test:postgres`, runs the conformance suite plus multi-connection tests (two writers racing on one head, a reader beside an open writer, lock wait, a real serialization retry) against a server named by `TESSERA_PG_URL`; without it the script exits nonzero with a clear message. `npm run check` stays offline, unchanged in behavior, with 0 skipped. Add an optional Azure job in `azure-pipelines.yml` that starts a PostgreSQL service container and runs `npm run test:postgres`.
3. Document M2 (pending/timeout not durable) and M3 (history records successes only) as current limits in `docs/persistence/README.md`. Do not implement them.

Constraints: keep all 952 tests; no other refactors; no new architecture docs; no blockchain, token, discovery or intake work.

Delivery (deliver files only):
- One new commit whose parent is `34bfc5c`, message without attribution trailers.
- Freeze it, then build the bundle, patch and SHA256SUMS right away, before any write-up, and attach them as delivered files.
- An independent review of the frozen commit by a reviewer who wrote none of it, against items 1–3, with findings by severity.
- Short report: commit and tree IDs, changed files, `TESSERA_STRICT_RUNTIME=1 npm run check` results, `npm run test:postgres` results with the server version used, review findings, limits.
- Do not claim hosted CI success. Do not push, open a PR or merge on `khaed1/Tessera`; the owner imports the bundle.
