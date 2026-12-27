Tessera Job 6.1 — Finish Archive Admission

Repo: khaed1/Tessera · Base: main 041155b02966ef9fd45548c729a893211d680340 (tree 35bcdf9966b84b0db7e899870f8592387299f377). Confirm both SHAs first.

Start from Job 6's partial work: on the base, overlay src/, schemas/ and test/ from identity-md-launches/goal-3943-tessera-job-6 @ 3a046f3e94b17fdabca11180d2457cbc52837a8b (not delivery/). Confirm tree 8a55a16a0813266f0831651023d6a5e122908c4a. Its report (job 71131bff) lists the gaps. Complete it; do not redesign. The Job 6 brief and Contract 3 (§28–43) stay the spec. Code is the source of truth. Implement, not a design.

1. Admission operation: submit, decide, determine, withdraw and reassess as authorized operations on the existing ledger. One store transaction rechecks grant, collection, current policy, candidate and prior decision; reads verified intake and current D-08 evidence; appends the decision, archive records, private evidence, receipt and one event per revision; any failure rolls all back. The append helper is not public.
2. Retries: same operation reference, actor and request replays the original result, including after a lost commit reply; changed input conflicts. Of concurrent decisions on one candidate one wins, the rest conflict.
3. Current access: the operation and public views use the latest determination for the scope. An older allowance after a denial or restriction cannot pass. Past Core records keep their original pin.
4. Coverage gaps: account each gap, public or sealed, separately; each needs its own policy justification and stays marked incomplete; a sealed justification stays private. Sealed evidence an imported store lacks reads as unknown, never as complete.
5. Integration: archive export, read and import, discovery type and head queries, search and inspect handle all admission types, with linked history. Intake records stay discoverable after every outcome.
6. Privacy: after a successful export, restore, search and inspect with seeded restricted and sealed data, no sealed content, ID or count appears in public output.

Out: anything outside the Job 6 brief; no reopened decisions.

Tests: every applicable §41 case end to end through the operation, each outcome and gate, mixed public and sealed gaps, stale determination, stale prior decision, unauthorized actor and foreign collection, retry, lost reply, concurrency, mid-write failure, PostgreSQL 16/17/18 for the admission suites. Old tests change only for bugs.

Done means a release, not green tests: one product commit with parent 041155b, no attribution trailers. Freeze it, then build and attach bundle, patch, SHA256SUMS; show the bundle and the patch each rebuild that tree. Full offline check and PostgreSQL 16/17/18 on that commit. Independent review of that exact commit by a non-author, findings by severity. Report. No hosted CI claims.
