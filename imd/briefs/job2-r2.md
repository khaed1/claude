# Tessera Job 2 R2 — Canonical Contracts Corrections

Repo: https://github.com/khaed1/Tessera
Base: branch `feature/job2-canonical-records` @ `ad597a24360e538ec80025b99ed380bad31351ea` (parent `main` @ `2e87b436`). Confirm the SHA first.
Code is the source of truth; `docs/architecture/` is background. If they disagree, follow the code and report it.
- Job 1 (merged, PR #1): toolchain, ArtifactReference/VerificationResult v1, offline verifier, CLI, Azure CI.
- Job 2 (unmerged review candidate): Model, ModelVersion, Artifact, Source records, schemas, `validateRecordSet`, 422 tests.

Do not rewrite Job 2. Using the canonical data contracts doc §5.3–5.14 and Contract 2 §12.3–12.7, §19, make focused corrections:

1. Add minimal records and schemas for Release Assertion, Manifest, Completeness Assessment, Artifact Occurrence/Acquisition and Transformation. If one is deferred, justify it and name the later stage.
2. Typed, attributed model/version lineage: fork, continuation, fine-tune, adapter-of, merge-of, reimplementation, others as needed.
3. Extend SourceRecord minimally (§12.3): asserted vs verified identity, control evidence, location/capture context, affiliations, validity period, confidence, limitations, disclosure restrictions.
4. Correction semantics (§5.11, §12.7): reason, source, time; links for supersession, dispute, correction.
5. Unknown fingerprint: reconcile §5.6 with §5.11 ("allowed if explicitly stated"). Represent it explicitly; define what projection to a Job 1 ArtifactReference does.
6. Derivation cycles: `validateRecordSet` checks the union of all revisions, sources and statuses, including disputed claims. Conflicting assertions must be preserved, not reject the set (§5.12). Define and test the right scope.
7. Shared vocabulary, minimal: (a) one status vocabulary keeping intake disposition, archive class (Core vs Historical Registry) and the four custody states (declared, observed, integrity-checked, recently retrievable) separate; (b) the Contract 2 Finding envelope (§12.6, §19). Map integrity results between C:858 and C:1749. Types, schemas, tests; no workflows.

Fixed: IDs stay `urn:tessera:<kind>:<uuidv4>`; `artifactId` stays Job 1's opaque string. Job 1 files unchanged; all 270 Job 1 tests pass. Keep Job 2 tests; justify any change.

Out of scope: database, persistence, auth, API, network, Hub, blockchain, workflows, new architecture docs.

Delivery (you cannot write to `khaed1/Tessera`; deliver files only):
- In your own workspace, make one new commit whose parent is `ad597a2`.
- Deliver it as a self-contained Git bundle plus a patch, with SHA256SUMS.
- Short report: changed files, each item mapped to its section, exact `TESSERA_STRICT_RUNTIME=1 npm run check` results, limits, deferrals.
- Do not claim hosted CI success. Do not push, open a PR or merge on `khaed1/Tessera`; the owner imports the bundle.
