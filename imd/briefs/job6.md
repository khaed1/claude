Tessera Job 6 — Archive Admission

Repo: khaed1/Tessera · Base: main @ 041155b02966ef9fd45548c729a893211d680340 (tree 35bcdf9966b84b0db7e899870f8592387299f377). Confirm both SHAs first.

Code is the source of truth; Contract 3 in docs/architecture/canonical-data-contracts-and-domain-interface-specifications.md §28–41 is the spec. Implement, not a design. Reuse existing records, capabilities, ledger and history.

1. Records: Candidate, Admission Policy (versioned data; no criteria, weights, quotas or ranking in code), Admission Decision, Core record, Registry record. Outcomes only as §34 (Core, Registry, both, partial, deferred, declined, withdrawn, superseded), never a bare accepted/approved/rejected or an intake word.
2. Authority: new capabilities admission.submit and admission.decide, deny by default, neither implied by any other. Submission is never admission. Each decision names its deciding authority and policy version; code assumes no single global curator, so independent operators can run their own curation. Recusal is recorded. No override flag.
3. Inputs: a Core candidate pins an intake disposition, verified by readParts or a public read path, never raw store.read. A Registry candidate may have no intake and claims no files.
4. Core gates, in code: refuse by default any incomplete-coverage Finding, missing or excluded components, and unknown, disputed or restricted rights (those go to deferred, declined or Registry). The first two pass only under an explicit policy clause with exact included and excluded scope; the incomplete status stays on the record and never becomes a pass. Security Findings do not block, but the decision must cite each one and the record shows it.
5. Consequences: Core admission records the public-download consequence with no second approval gate, subject to the separately recorded rights. Admission implies no rights, safety, authenticity, preservation, retrievability or execution; each stays separate. Decline or deferral never deletes or hides intake records.
6. History: reassessment appends a linked decision; the prior decision and its policy version stay. Sealed Findings never appear in public records or discovery before release.
7. Integrity: each decision commits in one store transaction under an operation reference; a retry replays, and of two concurrent decisions on one candidate one succeeds and the other gets a conflict. Discovery and inspect show admission state.

Out: storage, replication, retrieval (Jobs 7–8), voting, tokens, scoring.

Tests: every applicable §41 case, each gate in 4, unauthorized and stale transitions, retries, concurrent decisions, sealed-evidence leaks, mid-write failure, PostgreSQL 16/17/18. Old tests change only for a real bug.

Delivery: deliver files only. One commit, parent 041155b, no attribution trailers. Freeze it, then build and attach bundle, patch, SHA256SUMS. Independent review of the final commit by a non-author, findings by severity. Report. No hosted CI claims.
