Tessera Job 6.4 — admission re-review

Repo: github.com/khaed1/Tessera · Base: main 041155b02966ef9fd45548c729a893211d680340. Candidate: commit f5574c7795c591e91ea7c056d277b71c5127e7d8, tree 861a9e30d71af9288dcd5063763c2949ae0beebc, parent 041155b, not on GitHub. Bundle, patch, SHA256SUMS: github.com/khaed1/claude, branch claude/kind-shannon-ipnors, folder imd/verification/job6-1/round6/release/. First confirm checksums, bundle verify, fetch gives that commit and tree, patch on 041155b gives it too.

Code is the source of truth. Review only: change no source code.

Scope: the whole admission domain on this commit. Check the code against Contract 3 (docs/architecture/canonical-data-contracts-and-domain-interface-specifications.md, §28–43), read in full. Previous review: khaed1/claude imd/verification/job6-3/ (imd-report.md, imd-probes/). Earlier rulings: HANDOFF.md (Job 6, 6.1 rows), imd/verification/.

Check in particular:
1. Every Job 6.3 finding: POL-1, RL-3-R (with its R2/R3 forms), COLL-1, RMA, RP-1 to RP-6, CF-1, and the export Info note. Re-run your probes; say for each fixed, partly fixed or open, with evidence. Confirm Job 6.2 fixes still hold.
2. Whether the fixes broke anything: recusal (one direct hop, original source only), sealed data, uniform held replies, Core authority, times bound to the operation clock, restore applying the live rules.
3. Judge these choices, each as a real defect or an acceptable bounded limit:
   a. Replacement is resolved per original recusal. Designations that cannot see each other: one on the target wins, else the latest. An entry matching no original's conflict text serves all that actor's reaching originals.
   b. A bad policy row blocks every earlier policy started by its commit time; an earlier policy starting later takes effect at its time; unknown commit time blocks all. A legacy decision that used the blocked fallback keeps that store's export refused.
   c. COLL-1: another actor's request on an occupied held reference is kept as its own entry, shown to curators under a separate held reference; the first published takes the shared reference.
   d. Registry outcomes need an identifiable assessment basis; older stores or archives with bare Registry decisions no longer export or restore.
   e. Sealed Findings are not archived, so that part of RP-3 is checked on live writes only.
4. Anything else that breaks the Contract.

Accepted limits, not to be counted unless worse than documented: F9/N4 linear cost, F11/F12 literal-text limits, F13/N7 unauthenticated restore, held state lost on restore, N6 human publication policy, RL-1 and RL-2, refusing unsupported date forms. CC-8 (asOf as history) is deferred by the owner: do not count it.

Delivery: files only. A report with a verdict (RELEASE or HOLD; HOLD only for an unresolved High or Medium), a status table for every earlier finding; each new finding with severity, file:line and a reproducible probe with output. Attach the probes. No hosted CI claims.
