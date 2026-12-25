# Tessera Job 4 R2 — Targeted corrections

Repo: https://github.com/khaed1/Tessera
Base: frozen Job 4 commit `4e5fe678f63626b99fc10d405aeb4aab93f8c8ca` (tree `447d2c2`), sole parent `main` @ `6edf375`. Take it from `identity-md-launches/goal-3897-tessera-job-4` @ `36ddf7f`, `delivery/job4-final/tessera-job4.bundle`. Confirm the SHAs first.
Read the Job 4 report and both reviews there. Do not redesign or expand scope. Fix only these:

1. M-1, bounded inbound discovery on PostgreSQL. Rows examined must not grow with unrelated records. Use a target-keyed access path with deterministic order and cursor pagination, not dependent on planner statistics. Add live tests with clustered inbound targets at 5,000 and 10,000 records, first and continuation pages, checking `EXPLAIN (ANALYZE, FORMAT JSON)` for bounded work, not only correct results.
2. M-2, environment isolation. `inspect --postgres` uses only `TESSERA_PG_URL`; ambient `PGPORT`, `PGHOST`, `PGUSER`, `PGDATABASE`, `PGPASSWORD` and other `PG*` variables neither override nor fill it, and cause no delay or undocumented exit code. Test malformed and valid `PGPORT`, with and without a URL port.
3. M-3, archive size. Enforce the 256 MiB limit while reading, so a file that grows or is replaced after the check cannot bypass it. Keep the error handling and document the per-call replay cost.
4. L-7, text output also escapes U+200E, U+200F, U+061C, zero-width characters and U+FEFF. Test it.
5. The strict-check failure in `test/pg-client-socket.test.mjs` (also on the base) is a test bug, not a sandbox limit: a long TMPDIR pushes the Unix socket path past 107 bytes, listen() fails unhandled and Node aborts. Build the socket directory under TMPDIR only if the full path fits in 100 bytes, else under /tmp; reject listen errors. Do not skip or weaken the test.

Constraints: no change to canonical semantics, authorization, `verify` or other features; no new dependency; keep all 1230 tests.

Delivery (deliver files only):
- One new commit whose parent is `4e5fe67`, message without attribution trailers.
- Freeze it, then build the bundle, patch and SHA256SUMS at once and attach them.
- An independent review of the frozen commit by a reviewer who wrote none of it, against points 1–5, findings by severity.
- Short report: commit and tree IDs, changed files, the M-1 plans before and after, `TESSERA_STRICT_RUNTIME=1 npm run check` (must exit 0) and `npm run test:postgres` results with the server version, review findings, limits.
- Do not claim hosted CI success.
