// Submitter grant expires (or is revoked) between hold and publish.
import { F, createMemoryStore, log, fmt, createAdmissionOperations, createAuthorizer } from "./h.mjs";
const cfg = F.collections(); const { core, admission, grants } = cfg;
const sg = { ...core.submit.grant, id: "short-submit", actorId: "submitter-x", expiresAt: "2026-03-01T10:30:00.000Z" };
const store = createMemoryStore();
let now = F.AT; const clock = () => now;
const run = await F.publishIntake(store);
const mk = gs => createAdmissionOperations({ store, authorizer: createAuthorizer(gs, admission), clock });
let ops = mk([...grants, sg]);
const pol = F.policy(); log("policy", fmt(await ops.publishPolicy(core.decide.actor, core.decide.grant, { operationRef: "p", record: pol })));
const c = F.candidate({ run, serial: 2 }, { submittedBy: { actorId: "submitter-x", capabilityId: "short-submit", action: "admission.submit", basis: "x" } });
log("hold at 10:00:", JSON.stringify(await ops.submit({ id: "submitter-x" }, sg, { operationRef: "s", record: c })));
now = "2026-03-02T00:00:00.000Z";
log("publish after submitter grant expired:", fmt(await ops.publishHeld(core.decide.actor, core.decide.grant, { operationRef: "s", collectionId: core.collectionId })));
const st = await ops.status("s"); log("receipt:", st.status, st.receipt?.actorId, st.receipt?.capabilityId, st.receipt?.committedAt);
// revoked: grant removed from the authorizer entirely
const c2 = F.candidate({ run, serial: 3 }, { submittedBy: { actorId: "submitter-x", capabilityId: "short-submit", action: "admission.submit", basis: "x" } });
now = F.AT; ops = mk([...grants, sg]);
log("hold #2:", JSON.stringify(await ops.submit({ id: "submitter-x" }, sg, { operationRef: "s2", record: c2 })));
ops = mk([...grants]); // grant revoked
log("publish after grant revoked:", fmt(await ops.publishHeld(core.decide.actor, core.decide.grant, { operationRef: "s2", collectionId: core.collectionId })));
