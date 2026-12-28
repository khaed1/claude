// F1 with held submissions: a recused curator neither lists, publishes nor rejects held requests for the subject.
import { F, createAdmissionOperations, createAuthorizer, createMemoryStore, fmt, log } from "./h.mjs";
const store = createMemoryStore();
const cfg = F.collections(); const { other, admission, grants } = cfg; const H = {};
for (const actorId of ["B"]) {
  const grant = { ...other.decide.grant, actorId, id: actorId + "-grant" }; grants.push(grant);
  admission.collections[0].curators.push(actorId); H[actorId] = { actor: { id: actorId }, grant };
}
const ops = createAdmissionOperations({ store, authorizer: createAuthorizer(grants, admission), clock: () => F.AT });
const A = other.decide; const raw = (m, h, rec, ref) => m(h.actor, h.grant, { operationRef: ref, record: rec });
const ctx = { collection: other, policy: F.policy({ collection: other }), candidate: F.candidate({ collection: other, withoutIntake: true }) };
await raw(ops.publishPolicy, A, ctx.policy, "policy");
await raw(ops.submit, other.submit, ctx.candidate, "submit");
log("B publishes c1:", fmt(await ops.publishHeld(H.B.actor, H.B.grant, { operationRef: "submit", collectionId: other.collectionId })));
const rv = F.review({ ...ctx, serial: 2 }, { assessments: [], reviewers: [{ actorId: "panel" }], recordedBy: { actorId: A.actor.id, basis: "x" },
  recusals: [{ actorId: A.actor.id, conflict: "Employee.", scope: "Model.", replacement: { kind: "pending" } }] });
log("A self-recuses:", fmt(await raw(ops.review, A, rv, "rv")));
const c2 = F.candidate({ collection: other, withoutIntake: true, serial: 4 });
const c3 = F.candidate({ collection: other, withoutIntake: true, serial: 5 }, { subject: { kind: "unresolved", description: "Something else entirely." } });
await raw(ops.submit, other.submit, c2, "same-subject"); await raw(ops.submit, other.submit, c3, "other-subject");
const w = F.decisionSet("withdrawn", { ...ctx, serial: 1 }).decision;
log("withdraw c1 held:", JSON.stringify(await raw(ops.withdraw, other.submit, w, "wd")));
const la = await ops.listHeld(A.actor, A.grant, { collectionId: other.collectionId });
log("A lists:", la.items.map(i => i.operationRef).join(","));
log("A publish same-subject:", fmt(await ops.publishHeld(A.actor, A.grant, { operationRef: "same-subject", collectionId: other.collectionId })));
log("A reject same-subject:", fmt(await ops.rejectHeld(A.actor, A.grant, { operationRef: "same-subject", collectionId: other.collectionId })));
log("A publish withdrawal of c1:", fmt(await ops.publishHeld(A.actor, A.grant, { operationRef: "wd", collectionId: other.collectionId })));
log("A publish other-subject:", fmt(await ops.publishHeld(A.actor, A.grant, { operationRef: "other-subject", collectionId: other.collectionId })));
log("A publish replay of published 'submit':", fmt(await ops.publishHeld(A.actor, A.grant, { operationRef: "submit", collectionId: other.collectionId })));
