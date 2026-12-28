// Decider declares own recusal inside the decision; recused curator and held queue; cross-collection.
import { F, createAdmissionOperations, createAuthorizer, createMemoryStore, fmt, log } from "./h.mjs";
const store = createMemoryStore();
const cfg = F.collections(); const { other, admission, grants } = cfg; const H = {};
for (const actorId of ["B", "C"]) {
  const grant = { ...other.decide.grant, actorId, id: actorId + "-grant" }; grants.push(grant);
  admission.collections[0].curators.push(actorId); H[actorId] = { actor: { id: actorId }, grant };
}
const ops = createAdmissionOperations({ store, authorizer: createAuthorizer(grants, admission), clock: () => F.AT });
const A = other.decide;
const ctx = { collection: other, policy: F.policy({ collection: other }), candidate: F.candidate({ collection: other, withoutIntake: true }) };
const raw = (m, h, rec, ref) => m(h.actor, h.grant, { operationRef: ref, record: rec });
log("policy", fmt(await raw(ops.publishPolicy, A, ctx.policy, "policy")));
log("submit held", fmt(await raw(ops.submit, other.submit, ctx.candidate, "submit")));
log("A publishes", fmt(await ops.publishHeld(A.actor, A.grant, { operationRef: "submit", collectionId: other.collectionId })));
const d = F.decisionSet("declined", ctx).decision;
const selfInDecision = { ...d, recusals: [{ actorId: A.actor.id, conflict: "Employee of publisher.", scope: "This model.", replacement: { kind: "pending" } }] };
log("A declines while declaring own recusal in the same decision:", fmt(await raw(ops.decide, A, selfInDecision, "d-self")));
// now A is recused; second held candidate same subject
const c2 = F.candidate({ collection: other, withoutIntake: true, serial: 4 });
log("submit c2 held", fmt(await raw(ops.submit, other.submit, c2, "submit2")));
const la = await ops.listHeld(A.actor, A.grant, { collectionId: other.collectionId });
const lb = await ops.listHeld(H.B.actor, H.B.grant, { collectionId: other.collectionId });
log("listHeld A sees:", la.items.map(i => i.operationRef).join(",") || "(none)", "| B sees:", lb.items.map(i => i.operationRef).join(","));
log("A publishHeld submit2:", fmt(await ops.publishHeld(A.actor, A.grant, { operationRef: "submit2", collectionId: other.collectionId })));
log("A rejectHeld submit2:", fmt(await ops.rejectHeld(A.actor, A.grant, { operationRef: "submit2", collectionId: other.collectionId })));
log("A publishHeld unknown ref:", fmt(await ops.publishHeld(A.actor, A.grant, { operationRef: "nothing", collectionId: other.collectionId })));
log("B publishHeld submit2:", fmt(await ops.publishHeld(H.B.actor, H.B.grant, { operationRef: "submit2", collectionId: other.collectionId })));
await store.close();
