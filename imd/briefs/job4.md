# Tessera Job 4 — Discovery + CLI Inspect

Repo: https://github.com/khaed1/Tessera
Base: `main` @ `6edf37569d49f2f3fce18c3f9250a36b40b52e55` (tree `e75c05e`; Jobs 1–3). Confirm both SHAs first.
Code is the source of truth: reuse `src/contracts/`, `src/persistence/`, `src/cli/verify.ts`; read `docs/persistence/`. Implement, not a design.

Goal: a read-only discovery and inspection layer over stored canonical records, with a CLI.

1. Read API, extending the store read port additively, on both adapters:
   - lookup by subject ID (head) and revision ID (any revision); a subject's history, distinct from its head;
   - list by record type; find models by `name` or `alternativeNames` (exact or case-insensitive after NFC; no fuzzy matching, no ranking); an ambiguous name returns every match;
   - follow only references recorded in canonical records, both directions, one hop per call, with naming the field.
   - No unbounded scans: use a derived lookup index written in the same transaction as the revisions, rebuilt from stored revisions by a migration and after archive import. Canonical rows stay the only source of truth.
   - Cursor pagination, stable order, default and maximum page size, boundary-tested.
2. Authorization: there is no read capability today. Add `records.read`, scoped by record type and deny by default, without changing existing grants or actions. No disclosure or redaction rules exist yet; do not invent them.
3. CLI: a new `inspect` bin following `verify` (usage, `--json`, documented exit codes), reading either an archive directory or a PostgreSQL URL from `TESSERA_PG_URL`, never printed. Text and JSON output; malformed input is a usage error. Keep `verify` unchanged.
4. Output states only what records state: record validity is not verification, admission or trust; no availability or ranking claims.

Constraints: keep all 1099 tests and existing public interfaces; justify any new dependency; no intake, admission, storage network, retrieval, Hub/API, blockchain or unrelated refactors; no new architecture docs.

Tests: both adapters (PGlite offline), `npm run test:postgres` live, and the CLI against an archive directory. Cover missing IDs, ambiguous names, empty results, page boundaries, history, both traversal directions, denied reads, malformed input, deterministic output, and index rebuild after import.

Delivery (deliver files only):
- One new commit whose parent is `6edf375`, message without attribution trailers.
- Freeze it, then build the bundle, patch and SHA256SUMS at once and attach them.
- An independent review of the frozen commit by a reviewer who wrote none of it, findings by severity.
- Short report: commit and tree IDs, changed files, index and pagination choices, `TESSERA_STRICT_RUNTIME=1 npm run check` and `npm run test:postgres` results with the server version, review findings, limits.
- Do not claim hosted CI success. Do not push, open a PR or merge on `khaed1/Tessera`; the owner imports the bundle.
