# Tessera Job 3 — Write Foundations (Durable Operations, History, Persistence, Authorization)

Repo: https://github.com/khaed1/Tessera
Base: `main` @ `<SHA after Job 2 + R2 + R3 merge>`. Confirm the SHA first.
Code is the source of truth; `docs/architecture/` is background. If they disagree, follow the code and report it.
- Job 1: toolchain, ArtifactReference/VerificationResult, offline verifier, CLI, Azure CI.
- Job 2 + R2 + R3: eleven canonical record kinds, Status, Finding, `validateRecordSet`.

Build the write foundations from step 3 of the plan (baseline §17.8, B:1355-1365, hard gate 6). Reuse the canonical contracts; do not redesign them.

1. Canonical serialization: deterministic JSON per RFC 8785 (JCS) for canonical records, with tests for Unicode and number edge cases. Records stay valid without it; it is used for request comparison and exports.
2. Storage port: a storage-neutral interface for appending and reading canonical records and history. Implement a PostgreSQL adapter (R §13.2). Tests must run offline from `vendor/npm`; use an embedded PostgreSQL-compatible engine for tests, or explain an equivalent.
3. Append-only history: every accepted change appends an event with operation reference, actor, time, target and outcome. No update or delete of canonical rows. History survives a restart (test it).
4. Durable operations: caller-supplied operation reference. Same reference and same request returns the stored result; a different request under the same reference is a conflict. Expected-revision preconditions reject stale writes. Outcomes keep pending, partial, conflict, timeout, denied, unavailable and failed distinct.
5. Authorization at the owning domain: every write takes an explicit actor and capability with scope; deny by default; no login, sessions or identity provider yet. Login alone never grants a write.
6. Portable export and import: all canonical records and history as JCS JSON Lines with a SHA-256 manifest; importing into an empty store reproduces it exactly. Nothing may depend on PostgreSQL to read an export.

Use PostgreSQL features freely inside the adapter, but keep domain rules and the storage port's behavior out of database-only logic (no triggers or stored procedures for business rules), so the store stays replaceable (R:360, B:1556). Keep contracts free of database, API or blockchain specifics. Keep all existing tests passing.

Out of scope: HTTP API, Hub, CLI search/inspect, intake, admission, preservation, storage providers, network, signatures, blockchain, architecture docs.

Delivery (deliver files only):
- Deliver one new commit whose parent is the base above.
- Include an independent review of the final code against items 1–6, with its findings.
- Deliver a self-contained Git bundle, patch and SHA256SUMS.
- Short report: changed files, choices made (engine, migrations, capability shape), exact `TESSERA_STRICT_RUNTIME=1 npm run check` results, review findings, limits.
- Do not claim hosted CI success. Do not push, open a PR or merge on `khaed1/Tessera`; the owner imports the bundle.
