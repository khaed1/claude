# Tessera Job 2 R4 — Bounded Lineage Validation

Repo: https://github.com/khaed1/Tessera
Base: branch `feature/job2-r3-hardening` @ `6c15f1dc58863a3d0f23cb5351c3655adc7ab255` (parent: R2 `e78a901`). Confirm the SHA first.
Code is the source of truth; `docs/architecture/` is background. Do not rewrite contracts or expand Job 2 scope.

Problem (from the R3 review): lineage validation in `src/contracts/canonical/lineage.ts` has no resource bound.
- A 95-record case (a chain of 12 diamonds closed by a two-edge cycle) took about 14.4 seconds, mostly in `cycleThrough` building the explanation.
- Interlocked changing-child forks can make the acyclic-choice search exponential (`records.md` 260–263).

Required: a deterministic, documented validation-work budget, or an equally effective bounded algorithm, for lineage and, if it shares the search, derivation.

1. Count the budget in work steps, never in wall-clock time, so the same input gives the same verdict on every machine and node.
2. Never accept a set because the budget ran out.
3. When exceeded, return one explicit, stable issue code (for example `validation-budget-exceeded`), distinct from `derivation-cycle` and other rule errors, so callers can tell "too costly to decide" from "invalid".
4. Within budget, keep R3's accept/reject verdicts unchanged.
5. Keep unrelated forks fast, and bound the explanation step too, not only the search.
6. Document the default limit, whether callers may change it, and what callers should do on exceeded (reject untrusted input; do not treat it as proof of a cycle).
7. Regression tests: the reported 95-record case, increasing interlocked forks, 256 unrelated forks, budget exhaustion, and verdict parity with R3 on sets that finish within budget.

Keep all R3 behavior and the existing 756 tests; justify any changed test. No schema or identity changes.

Out of scope: persistence, API, workflows, Hub, network, blockchain, architecture docs.

Delivery (deliver files only):
- Deliver one new commit whose parent is `6c15f1d`.
- Include an independent review of the final code against items 1–7, with its findings.
- Deliver a self-contained Git bundle, patch and SHA256SUMS.
- Short report: changed files, the budget chosen and why, timings for the regression cases, exact `TESSERA_STRICT_RUNTIME=1 npm run check` results, review findings, limits.
- Do not claim hosted CI success. Do not push, open a PR or merge on `khaed1/Tessera`; the owner imports the bundle.
