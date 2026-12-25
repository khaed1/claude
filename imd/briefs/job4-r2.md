# Tessera Job 4 R2 — Targeted corrections

Repo: https://github.com/khaed1/Tessera
Base: frozen Job 4 commit `4e5fe678f63626b99fc10d405aeb4aab93f8c8ca` (tree `447d2c2`), sole parent `main` @ `6edf375`. Take it from `identity-md-launches/goal-3897-tessera-job-4` @ `36ddf7f`, `delivery/job4-final/tessera-job4.bundle`. Confirm the SHAs first.
Read the Job 4 report and both reviews there. Do not redesign or expand scope. Fix only these:

1. M-1, bounded inbound discovery on PostgreSQL. Rows examined must not grow with unrelated records. Back it with a target-keyed index path, deterministic order and cursor pagination; success must not rely on hand-tuned statistics or planner hints. Live tests with realistic data and clustered inbound targets at 5,000 and 10,000 records, first and continuation pages, comparing `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` before and after to show the index path and bounded work.
2. M-2, environment isolation. `inspect --postgres` uses only `TESSERA_PG_URL`: no silent fallback to `PGPORT`, `PGHOST`, `PGUSER`, `PGDATABASE`, `PGPASSWORD` or any other `PG*` variable, whether or not the URL sets that part; no delay or undocumented exit code. Test values that conflict with the URL, parts the URL omits, and malformed `PGPORT`.
3. M-3, archive size. Enforce the 256 MiB limit while reading, so a file that grows or is replaced after the check cannot bypass it. Keep the error handling and document the per-call replay cost.
4. L-7, CLI text output also escapes U+200E, U+200F, U+061C, zero-width characters and U+FEFF. Display only: stored names, JSON output and search are unchanged. Test with Arabic names.
5. The strict-check failure in `test/pg-client-socket.test.mjs` (also on the base) is a test bug, not a sandbox limit: a long TMPDIR pushes the Unix socket path past 107 bytes, listen() fails unhandled and Node aborts. Fix only that: build the socket directory under TMPDIR if the full path fits in 100 bytes, else under /tmp, and reject listen errors. No change to `pg-client` or the test's checks; document the cause in the report.

Constraints: no change to canonical semantics, authorization, `verify` or other features; no new dependency; keep all 1230 tests. Run `npm run test:postgres` on PostgreSQL 16, 17 and 18 (embedded-postgres builds are fine), results per version.

Delivery (deliver files only):
- One new commit whose parent is `4e5fe67`, message without attribution trailers.
- Freeze it, then build the bundle, patch and SHA256SUMS at once and attach them.
- An independent review of the frozen commit by a reviewer who wrote none of it, against points 1–5, findings by severity.
- Short report: commit and tree IDs, changed files, the M-1 plans before and after, `TESSERA_STRICT_RUNTIME=1 npm run check` (must exit 0) and `npm run test:postgres` results per server version, review findings, limits.
- Do not claim hosted CI success. Commit and push only to your own goal repository; no push or PR to `khaed1/Tessera`.
