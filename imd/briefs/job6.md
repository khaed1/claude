Tessera Job 6 — Archive Admission

Repo: khaed1/Tessera · Base: main @ 041155b02966ef9fd45548c729a893211d680340 (tree 35bcdf9966b84b0db7e899870f8592387299f377). Confirm both SHAs first.

Code is the source of truth; spec: Contract 3, docs/architecture/canonical-data-contracts-and-domain-interface-specifications.md §28–41. Implement, not a design.

1. Collections: each collection has its own curators and versioned Admission Policy (data; no criteria, weights, quotas or ranking in code). admission.submit and admission.decide are new, deny by default, scoped per collection. No global curator: Tessera Core is one collection among any number. Submission is never admission. Recusal recorded.
2. Inputs: Core needs an intake disposition verified by readParts or a public read path, never raw store.read. Registry needs none and claims no files.
3. Outcomes, each one decision naming authority, policy version, rationale, evidence, uncertainty:
- core: Core record pinning the intake and its manifest entries;
- registry: Registry record, no files;
- both: one Core and one Registry record, cross-linked, separate scopes;
- partial: Core record listing included and excluded manifest entries, only under a policy clause;
- deferred: no record, candidate open, required conditions stated;
- declined: no record, reconsideration possible;
- withdrawn: by submitter; candidate closed, evidence kept;
- superseded: new decision citing the prior one; history stays.
Never a bare accepted/approved/rejected.
4. Core gates in code, refused by default: any incomplete-coverage Finding; missing entries (except partial); rights evidence not establishing public redistribution (use deferred, declined or registry). Incomplete coverage passes only under an explicit policy clause, stays on the record, never becomes a pass. Security Findings do not block; the decision cites each, the record shows it.
5. Consequences: core records the public-download consequence, no second approval. Admission creates no rights and implies no safety, authenticity, preservation, retrievability or execution. No outcome deletes or hides intake records.
6. Privacy: sealed Findings never reach public records or discovery before release.
7. Integrity: one store transaction per decision, per operation reference; retry replays; of two concurrent decisions on one candidate one wins, the other gets a conflict. Discovery and inspect show admission state.

Out: storage, replication, retrieval (Jobs 7–8), voting, tokens, scoring.

Tests: applicable §41 cases, each outcome and gate, two independent collections, unauthorized or stale transitions, retries, concurrency, sealed-evidence leaks, mid-write failure, PostgreSQL 16/17/18. Old tests change only for real bugs.

Delivery: deliver files only. One commit, parent 041155b, no attribution trailers. Freeze it, then build and attach bundle, patch, SHA256SUMS. Independent review of the final commit by a non-author, findings by severity. Report. No hosted CI claims.
