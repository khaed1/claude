# Tessera Job 3 — Persistence, Authorization, Operation History

Repo: https://github.com/khaed1/Tessera
Base: `main` @ `f330093cca937d8226359698998638a7eddebdf9` (Job 1 + Job 2 R2–R5). Confirm the SHA first.
Code is the source of truth; `docs/architecture/` is background. Implement, do not stop at a design.

Scope (step 3 of the plan; baseline §17.8, hard gate 6):
1. Persistence: a storage port for canonical records and history, with a PostgreSQL adapter (R §13.2). Atomic writes, consistent reads, defined concurrency, migrations. Tests run offline from `vendor/npm` using an embedded PostgreSQL-compatible engine, or explain an equivalent. Keep business rules out of database-only logic (no triggers or stored procedures), so the store stays replaceable (R:360, B:1556).
2. Durable operations: caller-supplied operation reference; same reference and request returns the stored result, a different request under it is a conflict. Expected-revision preconditions reject stale writes. Keep pending, partial, conflict, timeout, denied, unavailable and failed distinct.
3. Authorization at the domain boundary: every write takes an explicit actor and scoped capability; deny by default; unauthorized or failed writes leave no partial state. No login, sessions or identity provider yet.
4. Operation history: append-only event per state change (operation reference, actor, type, target, time, outcome, evidence reference). Survives failures and restarts. No secrets or needless sensitive copies.
5. Canonical JSON (RFC 8785) for request comparison and exports, with Unicode and number edge cases tested.
6. Portable export/import of all records and history as JCS JSON Lines with a SHA-256 manifest; import into an empty store reproduces it exactly; reading an export needs no PostgreSQL.
7. Resource limits: configurable, documented and boundary-tested limits on request size, record count per operation and stored record size, checked before unbounded work (Job 2's sort is not step-counted). Model/file intake limits belong to a later job.

Constraints: no new architecture docs; keep Job 1 and Job 2 behavior and all 797 tests; justify new dependencies; no blockchain, token or external services; no discovery, intake, admission or storage-network work.

Acceptance: records and history survive restarts; atomicity, recovery and concurrency tested; every write authorized; replay and conflict tested; export round-trips byte for byte; limits tested at their boundaries.

Delivery (deliver files only):
- One new commit whose parent is `f330093`.
- An independent review of the final code against items 1–7, with findings.
- A self-contained Git bundle, patch and SHA256SUMS.
- Short report: commit and tree IDs, changed files, choices (engine, migrations, capability shape, limits), exact `TESSERA_STRICT_RUNTIME=1 npm run check` results, review findings, limits.
- Do not claim hosted CI success. Do not push, open a PR or merge on `khaed1/Tessera`; the owner imports the bundle.
