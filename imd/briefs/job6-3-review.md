Tessera Job 6.3 — independent admission re-review

Repo: github.com/khaed1/Tessera · Base: main 041155b02966ef9fd45548c729a893211d680340. Candidate: commit 1ab6b934103afcc72d7fd3659e297084303b39df, tree fe8ecf46fa41e948857c000b0c329bb316d879ca, parent 041155b, not on GitHub. Bundle, patch, SHA256SUMS: github.com/khaed1/claude, branch claude/kind-shannon-ipnors, folder imd/verification/job6-1/round5/release/. First confirm checksums, bundle verify, that fetch gives that commit and tree, and that the patch on 041155b gives it too.

Code is the source of truth. Review only: change no source code.

Scope: the whole admission domain on this commit. Check the code against Contract 3 (docs/architecture/canonical-data-contracts-and-domain-interface-specifications.md, §28–43), read in full. Previous review: khaed1/claude imd/verification/job6-2/ (imd-report.md, imd-probes/). Earlier rulings: HANDOFF.md (Job 6, 6.1 rows), imd/verification/job6-1/.

Check in particular:
1. Every Job 6.2 finding: CC-1 to CC-11 (except CC-8), RL-3, RC-1, RC-2, RR-1, RR-2, RO-1, HO-1 to HO-4, AV-1, EF-4, CAL-1, HR-1, HR-2. Re-run your probes; say for each fixed, partly fixed or open, with evidence.
2. Whether the fixes broke anything: recusal (one direct hop, original source only), sealed data, uniform held replies, Core authority, times bound to the operation clock, restore replaying the same rules.
3. Judge these choices, each as a real defect or an acceptable bounded limit:
   a. Unsupported date-time forms (leap seconds, space for T, +05, +0500) are refused, not normalised. A stored bad policy row leaves only its own collection without a policy in effect. Confirm that such a row: never lets an older policy apply in a way that bypasses the refusal (judge also a valid policy scheduled before the bad row, which still takes effect at its time); has no effect on Core or any other collection; leaves the affected collection closed and safe.
   b. A Core outcome needs an identifiable assessment basis. The new rules run on write and restore, not on read: an older store breaking them still reads but no longer restores from export.
   c. HO-1: another actor on an occupied held reference gets the replies of a free one; their request is silently lost.
   d. A held candidate is related by the model its version and release belong to, before its subject is checked at publication.
4. Anything else that breaks the Contract.

Accepted limits, not to be counted unless worse than documented: F9/N4 linear cost, F11/F12 literal-text limits, F13/N7 unauthenticated restore, held state lost on restore, N6 human publication policy, RL-1 and RL-2. CC-8 (asOf as history) is deferred by the owner: do not count it.

Delivery: files only. A report with a verdict (RELEASE or HOLD; HOLD only for an unresolved High or Medium), a status table for every earlier finding, and every new finding with severity, file:line and a reproducible probe with its output. Attach the probes. No hosted CI claims.
