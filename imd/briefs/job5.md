# Tessera Job 5 — Intake + Validation

Repo: https://github.com/khaed1/Tessera
Base: `main` @ `86e7ba12c6bd4057a53b194c7a877e80388a013b` (tree `87f89ed`). Confirm both SHAs first.
Code is the source of truth: reuse Job 1 integrity, Job 2 records and statuses, Job 3 writes, authorization, limits. Implement, not a design.

Goal: bounded, isolated intake of a model package to a persisted disposition. Bad or oversized input is rejected; nothing is executed or admitted.

1. Input: a directory or a tar/zip archive (gzip allowed). Reject before heavy work: total and per-file size, file count, small-file count, metadata size, compression ratio, nesting depth, path length, absolute paths, `..`, links and device entries, and names that collide after NFC. Limits configurable, defaults justified, boundary-tested. No external programs.
2. Inspection never loads or runs content. Read safetensors and GGUF headers within limits; scan pickle files (`.bin`, `.pt`, `.pkl`) by opcode, never unpickling, recording imports as a Finding. Other files: hash and size only. SHA-256 per file via Job 1 contracts, in an `intake-observed` manifest.
3. Isolation: a technology-neutral isolation port with one tested implementation: a short-lived child process under Node's permission model (reads only the input; no child processes, workers or addons), empty environment, memory and time limits, killed and cleaned up on any outcome. Each result records its profile (`process`). Report which limits the host enforced. Containers and microVMs are later adapters; do not build them.
4. Disposition: persist one of Job 2's intake dispositions with its Findings and manifest via Job 3 durable operations under a new intake capability (deny by default). Never write an archive class or custody state.
5. Sealed queue: an embargoed Finding goes to a separate sealed area, not the public store. No read API; never in discovery, `inspect`, export or archives. Only a release capability publishes it, on or after its date, as a normal record with a history event naming when it was sealed.

Constraints: keep all 1247 tests and public interfaces; justify new dependencies; no admission, storage, retrieval, Hub/API, blockchain or unrelated refactors; no architecture docs.

Tests: hostile fixtures (zip/gzip bombs, traversal, links, colliding names, oversized headers, malicious pickle), a child over memory or time, disposition replay and conflict, both adapters, `npm run test:postgres` on PostgreSQL 16, 17, 18, and sealed Findings never leaking.

Delivery (deliver files only):
- One new commit whose parent is `86e7ba1`, message without attribution trailers.
- Freeze it; build the bundle, patch and SHA256SUMS at once and attach them.
- Independent review of the frozen commit by a non-author, findings by severity.
- Short report: commit and tree IDs, changed files, limits and defaults, isolation guarantees and gaps, `TESSERA_STRICT_RUNTIME=1 npm run check` and per-version `npm run test:postgres` results, review findings.
- Do not claim hosted CI success.
