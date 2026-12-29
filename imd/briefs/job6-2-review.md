Tessera Job 6.2 — independent final review of archive admission

Repo: github.com/khaed1/Tessera · Base: main 041155b02966ef9fd45548c729a893211d680340. Candidate: commit 1bf63b588d883a14a4b1ca1bceada47b9910ff75, tree f18cdfc2c1963a8e68cc539d51619dc8a66cf0c1, parent 041155b, not on GitHub. Fetch the bundle, patch and SHA256SUMS from github.com/khaed1/claude, branch claude/kind-shannon-ipnors, folder imd/verification/job6-1/round4/release/. Confirm both SHAs first: checksums, bundle verify, fetch gives that commit and tree, the patch on 041155b gives the same tree.

Code is the source of truth. This is a review, not an implementation: change no source code.

Scope: the whole admission domain on this commit, not only the latest repairs. Read Contract 3 (docs/architecture/canonical-data-contracts-and-domain-interface-specifications.md, §28–43) in full and check the code against it. Earlier rulings and findings are in khaed1/claude HANDOFF.md (Job 6 and 6.1 rows, intake trust rules) and imd/verification/job6-1/ (REVIEW.md, round2/, round3/ with probes).

Check in particular:
1. Recusal: barred from submit, reassess, review, assess, recording recusals, decide and held handling; one direct hop only (same model, same exact description, same pinned intake, or at least half the recused package bytes shared by distinct content hash and size). Judge two open limits: a candidate's own revisions widening its relations, and generic descriptions relating unrelated candidates. Say whether each is a real defect or an acceptable bounded limit.
2. Sealed data never public: sealed gaps invisible before release and shown after; held submissions give one uniform reply with no oracle by code, status, views, retries or timing.
3. Authority: Tessera Core decide and determine only by Tessera's designated authority; no grant bypass; time fields bound to the operation clock; restore replays the same rules.
4. Cost: the content overlap check and the full ledger rescans (F9, N4); report figures you obtain and whether the cost is acceptable now.
5. Anything else that breaks the Contract.

Accepted limits, not to be counted unless worse than documented: F9/N4 linear cost, F11/F12 literal-text limits, F13/N7 unauthenticated restore and held state lost on restore, N6 human publication policy.

Delivery: deliver files only. A report with a verdict (RELEASE or HOLD; HOLD only for an unresolved High or Medium), a status table for earlier findings, and every new finding with severity, file:line and a reproducible probe script with its output. Attach the probes. Done means the report and probes are delivered. No hosted CI claims.
