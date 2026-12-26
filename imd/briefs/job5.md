# Tessera Job 5 — Intake + Validation

Repo: https://github.com/khaed1/Tessera · Base: `main` @ `86e7ba12c6bd4057a53b194c7a877e80388a013b` (tree `87f89ed`). Confirm both SHAs first.
Code is the source of truth; reuse Jobs 1–3. Implement, not a design. Goal: bounded, isolated intake of a model package to a persisted disposition; nothing executed or admitted.

1. Input: a directory or tar/zip (gzip allowed). Reject early on sizes, file and small-file counts, metadata size, compression ratio, nesting depth, path length, absolute or `..` paths, links, special files, names colliding after NFC. No external programs.
2. Never load or run content. Read safetensors/GGUF headers by declared length, validated and capped; scan pickle files by opcode, never unpickling, and record imports as a Finding (not a safety claim). SHA-256 per file via Job 1 in an `intake-observed` manifest.
3. Isolation: a technology-neutral interface with one implementation: a short-lived child under Node's permission model (input read-only; no child processes, workers, addons), no inherited variables or secrets, budgets, always cleaned up. Results record the profile (`process`). No containers or microVMs.
4. Disposition: a Job 2 intake disposition with Findings and manifest, via Job 3 durable operations, under a new deny-by-default intake capability. Never set archive class or custody.
5. Sealed queue: embargoed Findings go to a sealed area off the public store: no read API, never in discovery, `inspect`, export or archives. A release capability publishes it on or after its date as a normal record; its history names when it was sealed.
6. Large models: stream, hashing incrementally with a bounded heap; no full copies or extraction. Budgets scale with bytes under hard caps (time, inactivity, compute, heap, scratch space, parallelism); default caps fit default sizes at a documented rate. Defaults accept at least a 1 TiB file and a 4 TiB package; report blockers, never lower silently. Asynchronous; per-file progress in operation status. A file changing mid-intake is rejected. Resume reuses a result only if hash, scanner version and policy match.

Limits configurable, defaults justified, boundary-tested. Keep all 1247 tests and public APIs; justify new dependencies; no storage, admission, retrieval, Hub/API, blockchain.

Tests: hostile fixtures (bombs, traversal, links, colliding names, oversized headers, malicious pickle), replay and conflict, both adapters, `npm run test:postgres` on PostgreSQL 16, 17, 18, no sealed leak. Sparse files for heap/boundaries, real data for throughput.

Delivery (deliver files only):
- One commit, parent `86e7ba1`, no attribution trailers. Freeze it, then build and attach bundle, patch, SHA256SUMS.
- Independent review by a non-author, findings by severity.
- Report: IDs, changed files, defaults, isolation gaps, throughput method/results, peak heap, `TESSERA_STRICT_RUNTIME=1 npm run check`, live results per version, review findings. No hosted CI claims.
