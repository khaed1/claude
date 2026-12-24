# Tessera Job 2 R5 — Close Budget Review Findings

Repo: https://github.com/khaed1/Tessera
Base: branch `feature/job2-r4-bounded-lineage` @ `727cfa9f8dcdfe867a2a42dcb6cf98b2f423d98f` (parent: R3 `6c15f1d`). Confirm the SHA first.
Code is the source of truth. Do not rewrite the lineage or derivation algorithms or expand Job 2 scope.

Fix the open findings from the R4 review (`delivery/REVIEW.md` of goal-3863):

1. F1, uncounted grouping work: SCC projection, `groupOf` walks and union-find in `lineage.ts` (about lines 127–156) must spend from the same step budget. Use union by rank or size. Add a test where grouping work alone exhausts the budget and the set is rejected, never accepted.
2. F2, explanation bound: commit the `shortcut95` reconstruction as a fixture and test that it exhausts the budget inside `cycleThrough` with `validation-budget-exceeded`.
3. F3: document that `{ workLimit: undefined }` equals omitting the option and selects the default.
4. Mixed-set test: derivation finds a cycle, then lineage exhausts the budget. The result keeps the budget issue and unrelated findings, and drops the incomplete `derivation-cycle`.
5. Order independence: the verdict, issue codes and step count must not depend on the order of records in the input. Validate in one canonical order (for example by `revisionId`) while issue paths still point to the caller's indexes. Test with shuffled copies of the budget and parity fixtures.

Constraints:
- Keep R4 behavior and all 765 tests; justify any changed test.
- Fail closed: exhaustion never accepts.
- Keep the default at 10,000,000 unless a shown correctness issue requires otherwise; never raise it to hide a regression.
- Report how F1 and item 5 move step counts for the R4 regression cases.

Out of scope: persistence, API, workflows, Hub, network, blockchain, schema or identity changes, architecture docs.

Delivery (deliver files only):
- Deliver one new commit whose parent is `727cfa9`.
- Include an independent review of the final code against items 1–5, with its findings.
- Deliver a self-contained Git bundle, patch and SHA256SUMS.
- Short report: changed files, step counts and timings before and after, exact `TESSERA_STRICT_RUNTIME=1 npm run check` results, review findings, limits.
- Do not claim hosted CI success. Do not push, open a PR or merge on `khaed1/Tessera`; the owner imports the bundle.
