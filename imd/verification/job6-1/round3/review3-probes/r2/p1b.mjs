// F7 grouping bypass: same intake package, different unresolved description -> recused curator decides Core.
import { F, createAdmissionOperations, createAuthorizer, createMemoryStore, fmt, log } from "./h.mjs";
const store = createMemoryStore();
const cfg = F.collections(); const { other, admission, grants } = cfg; const H = {};
for (const actorId of ["B", "C"]) {
  const grant = { ...other.decide.grant, actorId, id: actorId + "-grant" }; grants.push(grant);
  admission.collections[0].curators.push(actorId); H[actorId] = { actor: { id: actorId }, grant };
}
const ops = createAdmissionOperations({ store, authorizer: createAuthorizer(grants, admission), clock: () => F.AT });
const A = other.decide;
const pub = async (m, h, rec, ref) => { const r = await m(h.actor, h.grant, { operationRef: ref, record: rec });
  if (r.status !== "received") return fmt(r);
  return "received->" + fmt(await ops.publishHeld(H.C.actor, H.C.grant, { operationRef: ref, collectionId: rec.collectionId })); };
const run = await F.publishIntake(store);
const set1 = F.decisionSet("core", { run, collection: other });
log("policy", await pub(ops.publishPolicy, A, set1.policy, "policy"));
log("submit c1", await pub(ops.submit, other.submit, set1.candidate, "s1"));
const rv = F.review({ collection: other, policy: set1.policy, candidate: set1.candidate, serial: 2 }, { assessments: [], reviewers: [{ actorId: "panel" }],
  recordedBy: { actorId: A.actor.id, basis: "x" }, recusals: [{ actorId: A.actor.id, conflict: "Publisher employee.", scope: "This model.", replacement: { kind: "pending" } }] });
log("A self-recuses on c1:", await pub(ops.review, A, rv, "rv"));
log("A decides c1 core (expect denied):", fmt(await ops.decide(A.actor, A.grant, { operationRef: "d1", record: set1.decision })));
// second candidate, same intake, slightly different unresolved description
const c2 = F.candidate({ run, collection: other, serial: 5 }, { subject: { kind: "unresolved", description: "An early experimental checkpoint, re-uploaded." } });
log("submit c2 same intake, different description:", await pub(ops.submit, other.submit, c2, "s2"));
const set2 = F.decisionSet("core", { run, collection: other, serial: 5, policy: set1.policy, candidate: c2 });
log("determine (A, D-08):", fmt(await ops.determine(A.actor, other.determine.grant, { operationRef: "det", record: set2.determination })));
log("recused A admits c2 (same files) to Core:", fmt(await ops.decide(A.actor, A.grant, { operationRef: "d2", record: set2.decision })));
// resolved subject variant
const c3 = F.candidate({ run, collection: other, serial: 7 }, { subject: { kind: "resolved", modelId: F.id("model", 99) } });
log("submit c3 resolved unknown model id:", await pub(ops.submit, other.submit, c3, "s3"));
await store.close();
// Self-dealing variant: recused A also holds admission.submit and submits the new candidate directly.
{
  const store = createMemoryStore();
  const cfg = F.collections(); const { other, admission, grants } = cfg; const H = {};
  for (const actorId of ["B", "C"]) {
    const grant = { ...other.decide.grant, actorId, id: actorId + "-grant" }; grants.push(grant);
    admission.collections[0].curators.push(actorId); H[actorId] = { actor: { id: actorId }, grant };
  }
  const aSubmit = { ...other.submit.grant, actorId: other.curator, id: "a-submit" }; grants.push(aSubmit);
  const ops = createAdmissionOperations({ store, authorizer: createAuthorizer(grants, admission), clock: () => F.AT });
  const A = other.decide; const AS = { actor: A.actor, grant: aSubmit };
  const pub = async (m, h, rec, ref) => { const r = await m(h.actor, h.grant, { operationRef: ref, record: rec });
    if (r.status !== "received") return fmt(r);
    return "received->" + fmt(await ops.publishHeld(H.C.actor, H.C.grant, { operationRef: ref, collectionId: rec.collectionId })); };
  const run = await F.publishIntake(store);
  const set1 = F.decisionSet("core", { run, collection: other });
  await pub(ops.publishPolicy, A, set1.policy, "policy");
  await pub(ops.submit, other.submit, set1.candidate, "s1");
  const rv = F.review({ collection: other, policy: set1.policy, candidate: set1.candidate, serial: 2 }, { assessments: [], reviewers: [{ actorId: "panel" }],
    recordedBy: { actorId: A.actor.id, basis: "x" }, recusals: [{ actorId: A.actor.id, conflict: "Publisher employee.", scope: "This model.", replacement: { kind: "pending" } }] });
  log("[self] A self-recuses on c1:", await pub(ops.review, A, rv, "rv"));
  const c2 = F.candidate({ run, collection: other, serial: 5 }, { subject: { kind: "unresolved", description: "Same files, new words." },
    submittedBy: { actorId: other.curator, capabilityId: "a-submit", action: "admission.submit", basis: "x" } });
  log("[self] recused A submits c2 directly (not held):", await pub(ops.submit, AS, c2, "s2"));
  const set2 = F.decisionSet("core", { run, collection: other, serial: 5, policy: set1.policy, candidate: c2 });
  log("[self] A determines:", fmt(await ops.determine(A.actor, other.determine.grant, { operationRef: "det", record: set2.determination })));
  log("[self] recused A admits own c2 to Core:", fmt(await ops.decide(A.actor, A.grant, { operationRef: "d2", record: set2.decision })));
  await store.close();
}
