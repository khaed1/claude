Tessera Job 6 — Archive Admission

Repo: khaed1/Tessera · Base: main 041155b02966ef9fd45548c729a893211d680340 (tree 35bcdf9966b84b0db7e899870f8592387299f377). Confirm both SHAs first.

Code is the source of truth; spec: Contract 3 §28–43, docs/architecture/canonical-data-contracts-*.md. Implement, not a design.

1. Each collection has own curators and versioned Admission Policy (data, no criteria in code). New capabilities admission.submit, admission.decide, access.determine: deny by default, none implies another. A grant covers only its collection; for Tessera Core, decide and determine are held only by Tessera's designated authority. No global curator.
2. Core needs an intake disposition verified by readParts or a public read, never raw store.read. Registry needs none and claims no files.
3. Every outcome appends an Admission Decision (authority, policy version, rationale, evidence, uncertainty); archive records only from:
- core: Core record pinning the intake and manifest entries;
- registry: Registry record, no files;
- both: linked Core and Registry records, separate scopes;
- partial: Core record listing included and excluded entries, by policy clause only;
- deferred: none; open, conditions stated;
- declined: none; may be reconsidered;
- withdrawn: none, by submitter;
- superseded: per new outcome, citing the prior one.
No bare accepted/approved/rejected.
4. Access Determination (D-08, §37–38), by an access.determine holder: allowed, restricted, denied or unknown for public download of a scope, with basis. It grants no redistribution, mirroring, modification or execution right. Code judges no licence; a bare evidence link is no permission. A later one changes current access, not past decisions.
5. Core gates, refused by default: no allowed determination for the exact scope (use deferred, declined or registry); any incomplete-coverage Finding; missing entries (except partial). Incomplete coverage passes only by explicit policy clause and stays incomplete. Security Findings do not block; the decision cites each; security or privacy limits go through D-08.
6. Core records the public-download consequence, no second approval. Admission creates no rights, implies no safety or preservation, hides no intake record.
7. Sealed or restricted Findings never reach public records or search.
8. One store transaction per decision and operation reference; retries replay; concurrent decisions: one wins, rest conflict.

Out: storage, replication, retrieval (Jobs 7–8), voting, tokens, scoring.

Tests: §41 cases, each outcome and gate, discovery and inspect, two collections, unauthorized or stale moves, retries, concurrency, leaks, mid-write failure, PostgreSQL 16/17/18. Old tests change only for bugs.

Delivery: deliver files only. One commit, parent 041155b, no attribution trailers. Freeze it, then build and attach bundle, patch, SHA256SUMS. Independent review of the final commit by a non-author, findings by severity. Report. No hosted CI claims.
