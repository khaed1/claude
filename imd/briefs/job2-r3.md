# Tessera Job 2 R3 — Cross-Record Validation Hardening

Repo: https://github.com/khaed1/Tessera
Base: branch `feature/job2-r2-corrections` @ `e78a901004b14c17735dd1d5e505d7451b4ef8af` (parent: Job 2 `ad597a2`, then `main` `2e87b436`). Confirm the SHA first.
Code is the source of truth; `docs/architecture/` is background. Check before you start: `TESSERA_STRICT_RUNTIME=1 npm run check` passes (686 tests).

Do not rewrite contracts or expand scope. Fix these gaps from the R2 report:

1. Change replacement consistency (`validateRecordSet`):
   - The replacement revision must have the same record kind as the target.
   - For correction, clarification and reassessment it must also have the same canonical subject.
   - Supersession may name a different subject of the same kind (e.g. a duplicate identity superseded by the correct one, per C §5.11). Document this rule.
   - Tests: wrong kind, wrong subject per action, valid same-subject and valid cross-subject supersession.
2. Transformation occurrence consistency:
   - Every referenced Occurrence revision must pin an artifact identity and revision that match an input or output the Transformation declares. Reject mismatched or unrelated ones.
   - Explicitly unresolved inputs stay unresolved: an occurrence must not resolve them or invent an identity. Define and document what is allowed.
   - Tests: valid input/output, mismatched artifact, mismatched revision, unrelated occurrence, unresolved input.
3. Lineage cycles: typed model/version lineage only rejects direct self-parenting. Add cycle detection across lineage assertions using the same per-source, disputed-excluded, current-head policy as `derivation.ts`. Test single-source cycles (reject) and pooled or disputed cycles (preserve).
4. Move `fixtures/canonical/completeness-assessment/invalid/partially-assessed-without-gap.json` to a name that matches its behavior; keep its tests.

Requirements: keep all R2 behavior and the existing 686 tests; justify any changed test. No schema or identity changes unless strictly needed. Update validators, tests and `docs/contracts/records.md` concisely.

Out of scope: new record families, workflows, persistence, API, network, Hub, blockchain, architecture docs.

Delivery (deliver files only):
- In your own workspace, make one new commit whose parent is `e78a901`.
- Have a separate item review the final integrated code against items 1–4 before delivery.
- Deliver a self-contained Git bundle, patch and SHA256SUMS.
- Short report: changed files, each item and its tests, exact `TESSERA_STRICT_RUNTIME=1 npm run check` results (Node 24.21.0, npm 11.19.0), review findings, limits.
- Do not claim hosted CI success. Do not push, open a PR or merge on `khaed1/Tessera`; the owner imports the bundle.
