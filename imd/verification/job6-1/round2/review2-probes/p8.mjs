// F3 / F4 / F5 / F2 re-run (adapted p8).
import { F, W, createMemoryStore, log, setup, V, exportStore, restoreArchive, createAdmissionOperations, fmt } from "./h.mjs";
const { projectIntake } = await import(W + "/dist/intake/projection.js");
const { createIntakePublication } = await import(W + "/dist/intake/publication.js");
const { createIntakeRelease } = await import(W + "/dist/intake/release.js");
const { canonicalIntakeRequest, intakeRequestDigest } = await import(W + "/dist/intake/identity.js");
const { claimIntake } = await import(W + "/dist/persistence/intake-state.js");
const { canonicalDigest } = await import(W + "/dist/persistence/jcs.js");
const { readAdmissionIntake } = await import(W + "/dist/admission/intake.js");
const { createAuthorizer } = await import(W + "/dist/persistence/authz.js");

// N1 (F3): submitter withdraws after Core admission
{ const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
  const run = await F.publishIntake(store);
  const set = F.decisionSet("core", { run });
  await s.c(s.ops.publishPolicy, core.decide, set.policy, "policy");
  await s.c(s.ops.submit, core.submit, set.candidate, "submit");
  await s.c(s.ops.determine, core.determine, set.determination, "det");
  log("N1 core:", await s.c(s.ops.decide, core.decide, set.decision, "core"));
  const w = F.decisionSet("withdrawn", { run, policy: set.policy, candidate: set.candidate, serial: 2, prior: set.decision }).decision;
  log("F3 submitter withdraws after Core (raw reply, then curator publish):", await s.c(s.ops.withdraw, core.submit, w, "withdraw"));
  log("F3 submitter retry reply:", fmt(await s.ops.withdraw(core.submit.actor, core.submit.grant, { operationRef: "withdraw", record: w })));
  log("F3 status(withdraw):", JSON.stringify(await s.ops.status("withdraw")).slice(0, 80));
  // F4: curator later declines -> Core view should say not current
  const sup = F.decisionSet("declined", { run, policy: set.policy, candidate: set.candidate, serial: 3, prior: set.decision }).decision;
  log("F4 curator reconsiders -> declined:", await s.c(s.ops.decide, core.decide, sup, "decline-after"));
  const v2 = await V.getArchiveRecord(store, set.archives[0].archiveRecordId);
  log("F4 Core view after decline: current", v2.current, "currentDecision", v2.currentDecision?.outcome, "currentArchiveRecords", v2.currentArchiveRecords.length, "latestAccess", v2.latestAccess?.result);
  const cs = await V.searchAdmission(store, { recordType: "core-archive-record" });
  log("F4 core search item current/currentOutcome:", cs.items[0].current, cs.items[0].currentOutcome);
  // F4: reconsider -> core again: new record must link 'replaces' to old core
  const set3 = F.decisionSet("core", { run, policy: set.policy, candidate: set.candidate, serial: 4, prior: sup, determination: set.determination });
  log("F4 reconsider -> core again:", await s.c(s.ops.decide, core.decide, set3.decision, "core-again"));
  const newCore = await store.read(async r => (await r.revision(set3.archives[0].revisionId))?.record);
  log("F4 new Core record links:", JSON.stringify(newCore?.links));
  await store.close();
}
// F4 Registry -> superseded by Core: earlier-record link
{ const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
  const run = await F.publishIntake(store);
  const reg = F.decisionSet("registry", { run });
  await s.c(s.ops.publishPolicy, core.decide, reg.policy, "policy");
  await s.c(s.ops.submit, core.submit, reg.candidate, "submit");
  log("registry:", await s.c(s.ops.decide, core.decide, reg.decision, "reg"));
  const later = F.decisionSet("superseded", { run, policy: reg.policy, candidate: reg.candidate, serial: 2, prior: reg.decision, replacement: "core" });
  await s.c(s.ops.determine, core.determine, later.determination, "det");
  log("superseded -> core:", await s.c(s.ops.decide, core.decide, later.decision, "core"));
  const stored = await store.read(async r => (await r.revision(later.archives[0].revisionId))?.record);
  log("F4 new Core record links:", JSON.stringify(stored?.links));
  const v = await V.getArchiveRecord(store, reg.archives[0].archiveRecordId);
  log("F4 registry view: current", v.current, "currentArchiveRecords", JSON.stringify(v.currentArchiveRecords.map(x => x.archiveClass)), "inbound links", v.links.items.length);
  // restore and compare
  const copy = createMemoryStore(); await restoreArchive(copy, await exportStore(store));
  const v2 = await V.getArchiveRecord(copy, reg.archives[0].archiveRecordId);
  log("F4 restored registry view equal:", JSON.stringify({ ...v, freshness: 0 }) === JSON.stringify({ ...v2, freshness: 0 }));
  await store.close();
}
// N3 (F5): rejected-at-intake package
{ const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
  const operationRef = "rejected-run"; const actor = { id: "inspector" };
  const grant = { id: "inspect", actorId: actor.id, recordTypes: "*", actions: ["intake.run", "intake.release"] };
  const auth = createAuthorizer([grant]);
  const request = { path: "inputs", scannerVersion: "scanner-1", policyDigest: canonicalDigest("policy") };
  const files = Array.from({ length: 3 }, (_, i) => ({ path: `in-${i}.pkl`, size: i + 1, sha256: canonicalDigest(i), findings: [], incomplete: false }));
  const projection = projectIntake({ ...request, operationRef, timestamp: F.AT, outcome: "rejected", reasonCode: "intake/path-collision", files }, { maxRecordBytes: 2400 });
  const requestDigest = intakeRequestDigest(canonicalIntakeRequest("intake.run", { actorId: actor.id, capabilityId: grant.id }, request));
  const lease = await store.transact(async tx => { await claimIntake(tx, { operationRef, requestDigest, at: F.AT }); return claimIntake.lease.acquire(tx, { operationRef, requestDigest, at: F.AT, owner: "w" }); });
  const pub = await createIntakePublication({ store, authorizer: auth, clock: () => F.AT }).publish(actor, grant, { ...request, operationRef, projection, owner: "w", fence: lease.lease.fence });
  log("N3 publish rejected:", pub.status);
  const disp = projection.publicRecords[2];
  const facts = await store.transact(tx => readAdmissionIntake(tx, disp.revisionId));
  const parts = [projection.publicRecords[1], ...(projection.continuations ?? [])];
  const run = { intake: { intakeId: facts.intakeId, intakeRevisionId: facts.intakeRevisionId }, parts, facts, disposition: disp };
  for (const outcome of ["core", "partial", "both", "registry"]) {
    const st = createMemoryStore(); // reuse? use same store with distinct serials
  }
  let serial = 1;
  const pol = F.policy();
  await s.c(s.ops.publishPolicy, core.decide, pol, "policy");
  for (const outcome of ["core", "both", "superseded", "registry"]) {
    serial++;
    const set = F.decisionSet(outcome, { run, policy: pol, serial, ...(outcome === "superseded" ? { replacement: "core" } : {}) });
    await s.c(s.ops.submit, core.submit, set.candidate, "sub" + serial);
    if (set.determination) await s.c(s.ops.determine, core.determine, set.determination, "det" + serial);
    if (set.prior) log("  prior", await s.c(s.ops.decide, core.decide, set.prior, "prior" + serial));
    log(`F5 ${outcome} on rejected-at-intake:`, await s.c(s.ops.decide, core.decide, set.decision, "d" + serial));
    if (outcome === "registry" && set.archives[0]) {
      const rec = await store.read(async r => (await r.revision(set.archives[0].revisionId))?.record);
      log("   registry record files:", JSON.stringify(rec?.files), "doesNotImply", rec?.doesNotImply?.join(","));
    }
  }
  await store.close();
}
// N9 (F2): sealed gap
for (const withGap of [true, false]) {
  const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
  const run = await F.publishIntake(store, { operationRef: "gap-intake", sealedGaps: withGap ? 1 : 0, sealed: withGap ? false : false });
  const gaps = (await run.readWithheld()).filter(f => f.concern === "incomplete-coverage");
  const set = F.decisionSet("core", { run });
  await s.c(s.ops.publishPolicy, core.decide, set.policy, "policy");
  await s.c(s.ops.submit, core.submit, set.candidate, "submit");
  await s.c(s.ops.determine, core.determine, set.determination, "det");
  if (withGap) log("F2 core w/ sealed gap, no exception (default refuse):", await s.c(s.ops.decide, core.decide, set.decision, "core0"));
  const exc = gaps.map(gap => ({ findingId: gap.findingId, findingRevisionId: gap.findingRevisionId, clauseKey: "limited", coverage: "incomplete", statement: "Private." }));
  log(`F2 [gap=${withGap}] core:`, await s.c(s.ops.decide, core.decide, set.decision, "core", withGap ? { privateIncompleteCoverage: exc } : {}));
  const view = await V.getArchiveRecord(store, set.archives[0].archiveRecordId);
  const srch = await V.searchAdmission(store, {});
  log(`F2 [gap=${withGap}] before release view.incompleteCoverage:`, JSON.stringify(view.incompleteCoverage), "counts", JSON.stringify(await store.read(r => r.counts())), "search items", srch.items.length);
  const rel = await createIntakeRelease({ store, authorizer: run.authorizer, clock: () => F.RELEASE_AT }).release(run.actor, run.grant, { operationRef: "release" });
  log(`F2 [gap=${withGap}] release:`, rel.status, rel.error?.code ?? "");
  const view2 = await V.getArchiveRecord(store, set.archives[0].archiveRecordId);
  log(`F2 [gap=${withGap}] after release view.incompleteCoverage:`, JSON.stringify(view2.incompleteCoverage));
  const s2 = await V.searchAdmission(store, { recordType: "core-archive-record" });
  log(`F2 [gap=${withGap}] after release search item incompleteCoverage:`, JSON.stringify(s2.items[0].incompleteCoverage));
  await store.close();
}
