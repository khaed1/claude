import { F, W, createMemoryStore, call, log, setup, V, exportStore } from "./h.mjs";
const { projectIntake } = await import(W + "/dist/intake/projection.js");
const { createIntakePublication } = await import(W + "/dist/intake/publication.js");
const { createIntakeRelease } = await import(W + "/dist/intake/release.js");
const { canonicalIntakeRequest, intakeRequestDigest } = await import(W + "/dist/intake/identity.js");
const { claimIntake } = await import(W + "/dist/persistence/intake-state.js");
const { canonicalDigest } = await import(W + "/dist/persistence/jcs.js");
const { readAdmissionIntake } = await import(W + "/dist/admission/intake.js");

if (false) // N1: submitter withdraws after a Core admission
{ const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
  const run = await F.publishIntake(store);
  const set = F.decisionSet("core", { run });
  await call(s.ops.publishPolicy, core.decide, set.policy, "policy");
  await call(s.ops.submit, core.submit, set.candidate, "submit");
  await call(s.ops.determine, core.determine, set.determination, "det");
  log("N1 core:", await call(s.ops.decide, core.decide, set.decision, "core"));
  const w = F.decisionSet("withdrawn", { run, policy: set.policy, candidate: set.candidate, serial: 2, prior: set.decision }).decision;
  log("N1 submitter withdraws after Core admission:", await call(s.ops.withdraw, core.submit, w, "withdraw"));
  const view = await V.getArchiveRecord(store, set.archives[0].archiveRecordId);
  log("N1 core view after withdrawal: decision", JSON.stringify(view.decision), "latestAccess", view.latestAccess?.result);
  const ds = await V.searchAdmission(store, { recordType: "admission-decision" });
  log("N1 decisions in search:", ds.items.map(i => i.outcome).join(","));
  // N2: curator supersedes Core with declined
  const sup = F.decisionSet("declined", { run, policy: set.policy, candidate: set.candidate, serial: 3, prior: w }).decision;
  log("N2 curator reconsiders -> declined (prior=withdrawal):", await call(s.ops.decide, core.decide, sup, "decline-after"));
  const v2 = await V.getArchiveRecord(store, set.archives[0].archiveRecordId);
  log("N2 Core view after later decline: archiveClass", v2.archiveClass, "decision", JSON.stringify(v2.decision), "latestAccess", v2.latestAccess?.result, "keys", Object.keys(v2).join(","));
  const cs = await V.searchAdmission(store, { recordType: "core-archive-record" });
  log("N2 core search item:", JSON.stringify(cs.items[0]));
  await store.close();
}
// N3: rejected-at-intake package admitted to Core
{ const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
  const operationRef = "rejected-run"; const actor = { id: "inspector" };
  const grant = { id: "inspect", actorId: actor.id, recordTypes: "*", actions: ["intake.run", "intake.release"] };
  const authorizer = F.collections().authorizer; const { createAuthorizer } = await import(W + "/dist/persistence/authz.js");
  const auth = createAuthorizer([grant]);
  const request = { path: "inputs", scannerVersion: "scanner-1", policyDigest: canonicalDigest("policy") };
  const files = Array.from({ length: 3 }, (_, i) => ({ path: `in-${i}.pkl`, size: i + 1, sha256: canonicalDigest(i), findings: [], incomplete: false }));
  const projection = projectIntake({ ...request, operationRef, timestamp: F.AT, outcome: "rejected", reasonCode: "intake/path-collision", files }, { maxRecordBytes: 2400 });
  const requestDigest = intakeRequestDigest(canonicalIntakeRequest("intake.run", { actorId: actor.id, capabilityId: grant.id }, request));
  const lease = await store.transact(async tx => { await claimIntake(tx, { operationRef, requestDigest, at: F.AT }); return claimIntake.lease.acquire(tx, { operationRef, requestDigest, at: F.AT, owner: "w" }); });
  const pub = await createIntakePublication({ store, authorizer: auth, clock: () => F.AT }).publish(actor, grant, { ...request, operationRef, projection, owner: "w", fence: lease.lease.fence });
  log("N3 publish rejected:", pub.status, JSON.stringify(pub.error ?? ""));
  if (pub.status === "succeeded") {
    const disp = projection.publicRecords[2];
    const facts = await store.transact(tx => readAdmissionIntake(tx, disp.revisionId));
    log("N3 disposition:", facts.disposition, "entries", facts.entries.map(e => e.presence).join(","), "findings", JSON.stringify(facts.findings.map(f => f.kind)));
    const parts = [projection.publicRecords[1], ...(projection.continuations ?? [])];
    const run = { intake: { intakeId: facts.intakeId, intakeRevisionId: facts.intakeRevisionId }, parts, facts, disposition: disp };
    const set = F.decisionSet("core", { run });
    await call(s.ops.publishPolicy, core.decide, set.policy, "policy");
    log("N3 submit:", await call(s.ops.submit, core.submit, set.candidate, "submit"));
    log("N3 determine:", await call(s.ops.determine, core.determine, set.determination, "det"));
    log("N3 Core admission of rejected-at-intake package:", await call(s.ops.decide, core.decide, set.decision, "core"));
    log("   incompleteCoverage cited:", JSON.stringify(set.decision.disposition.core.incompleteCoverage.length));
  }
  await store.close();
}
// N9: sealed gap visibility on the public Core record, before and after release
{ const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
  const run = await F.publishIntake(store, { operationRef: "gap-intake", sealedGaps: 1 });
  const [gap] = (await run.readWithheld()).filter(f => f.concern === "incomplete-coverage");
  const set = F.decisionSet("core", { run });
  await call(s.ops.publishPolicy, core.decide, set.policy, "policy");
  await call(s.ops.submit, core.submit, set.candidate, "submit");
  await call(s.ops.determine, core.determine, set.determination, "det");
  log("N9 core w/ sealed gap:", await call(s.ops.decide, core.decide, set.decision, "core", { privateIncompleteCoverage: [{ findingId: gap.findingId, findingRevisionId: gap.findingRevisionId, clauseKey: "limited", coverage: "incomplete", statement: "Private." }] }));
  const rec = await store.read(async r => (await r.revision(set.archives[0].revisionId)).record);
  log("N9 public Core record incompleteCoverage:", JSON.stringify(rec.incompleteCoverage), "coverage:", JSON.stringify(rec.coverage));
  const rel = await createIntakeRelease({ store, authorizer: run.authorizer, clock: () => F.RELEASE_AT }).release(run.actor, run.grant, { operationRef: "release" });
  log("N9 release:", rel.status);
  const facts = await run.read();
  log("N9 public incomplete-coverage findings after release:", facts.findings.filter(f => f.kind === "incomplete-coverage").length);
  const view = await V.getArchiveRecord(store, set.archives[0].archiveRecordId);
  log("N9 view after release (any incompleteness field?):", JSON.stringify({ ...view, links: view.links.items.length }));
  await store.close();
}
