# Tessera Job 5.1 — Large manifests + PyTorch pickle scan

Repo: https://github.com/khaed1/Tessera · Base: branch `feature/job5-intake` @ `54919be5f0feaeca257144514eeebfe52ffbc13f` (tree `14685a2`). Confirm both SHAs first.
Code is the source of truth; read `docs/intake.md`. Implement, not a design. Goal: remove the single-record manifest ceiling and scan pickles inside zip-based PyTorch files.

1. Manifest capacity. Today the whole `intake-observed` manifest must fit one 256 KiB record: about 630 files with ordinary names, and the rejection comes only after the whole package was inspected. Replace it with a multi-record manifest so the default `maxEntries` (10,000) always fits with paths up to `maxPathBytes`, and raise the `maxEntries` ceiling to at least 100,000. Keep Job 3 per-record, per-request and per-operation limits unchanged; write in several operations if needed.
2. Integrity. The disposition is published last and pins every manifest part by revision and an ordered digest over all parts, so a reader can prove the listing is complete. Parts without a disposition are never shown as a result and are safe to retry or abandon. Replay, conflict and lost-reply recovery hold across all parts. Discovery, `inspect`, export, archive and restore return the whole manifest. Add new schema versions; existing v1 records stay valid.
3. Early refusal. Anything that still cannot be recorded is refused before hashing starts, with a clear code.
4. PyTorch zip. For zip-based `.pt`, `.pth`, `.ckpt` and `.bin`, read members with the existing ZIP reader (stored and deflate) and scan each pickle member with the existing opcode scanner, never unpickling. Apply ratio, size, path and count limits inside the file. Report Findings against `<file>` with the member path. Coverage is complete only if every pickle member was scanned; otherwise keep the file incomplete. No archives nested further.

Keep all 1951 tests and public APIs; justify new dependencies; no admission, storage, retrieval, Hub/API, blockchain or unrelated refactors; no architecture docs. Update `docs/intake.md`.

Tests: 10,000 files end to end on both adapters; a part write that fails midway, then replay; completeness digest tampering; early refusal; PyTorch zips with a malicious `data.pkl`, a bomb, traversal and duplicate member names, a truncated member; `npm run test:postgres` on PostgreSQL 16, 17, 18.

Delivery (deliver files only):
- One commit, parent `54919be`, no attribution trailers. Freeze it, then build and attach bundle, patch, SHA256SUMS.
- Independent review by a non-author, findings by severity.
- Report: IDs, changed files, schema changes, new limits and their rationale, design limitations, `TESSERA_STRICT_RUNTIME=1 npm run check`, live results per version, review findings. No hosted CI claims.
