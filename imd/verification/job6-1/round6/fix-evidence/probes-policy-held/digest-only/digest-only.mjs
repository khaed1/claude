// A round-5 (1ab6b93) store keeps only a digest for another actor's request under an
// occupied held reference. Reopen it with the fixed build: that actor's replies are
// unchanged, nothing unreadable is listed, the owner's entry works as before.
import assert from "node:assert/strict";
import { resolve } from "node:path";
const [oldTree, newTree, dir] = process.argv.slice(2);
const code = r => r.error ? `${r.status}/${r.error.code}` : r.status;
async function open(tree) {
  const F = await import(tree + "/test/support/admission/fixtures.mjs");
  const { openPglite } = await import(tree + "/test/support/persistence/pglite.mjs");
  const { openPostgresStore } = await import(tree + "/dist/persistence/postgres/index.js");
  const { createAdmissionOperations } = await import(tree + "/dist/persistence/admission-operations.js");
  const { createAuthorizer } = await import(tree + "/dist/persistence/authz.js");
  const c = F.collections();
  const X = { actor: { id: "submitter-x" }, grant: { id: "grant-x", actorId: "submitter-x", actions: ["admission.submit"], recordTypes: "*", collectionId: c.other.collectionId } };
  const authorizer = createAuthorizer([...c.grants, X.grant], c.admission);
  const store = await openPostgresStore({ client: await openPglite(resolve(dir)), ownsClient: true });
  const ops = createAdmissionOperations({ store, authorizer, clock: () => F.AT });
  const by = h => ({ actorId: h.actor.id, capabilityId: h.grant.id, action: "admission.submit", basis: "Charter." });
  const cand = (n, h) => F.candidate({ serial: n, collection: c.other, withoutIntake: true }, { submittedBy: by(h) });
  const list = async () => (await ops.listHeld(c.other.decide.actor, c.other.decide.grant, { collectionId: c.other.collectionId })).items
    .map(i => [i.operationRef, i.actorId, i.state, i.heldRef ? "heldRef" : "-"]);
  return { F, c, X, ops, store, cand, list };
}
const v5 = await open(oldTree);
console.log("r5 policy", code(await v5.ops.publishPolicy(v5.c.other.decide.actor, v5.c.other.decide.grant, { operationRef: "policy", record: v5.F.policy({ collection: v5.c.other }) })));
console.log("r5 owner", code(await v5.ops.submit(v5.c.other.submit.actor, v5.c.other.submit.grant, { operationRef: "shared", record: v5.cand(10, v5.c.other.submit) })));
console.log("r5 X", code(await v5.ops.submit(v5.X.actor, v5.X.grant, { operationRef: "shared", record: v5.cand(20, v5.X) })));
console.log("r5 list", JSON.stringify(await v5.list()));
await v5.store.close();
const w = await open(newTree);
console.log("fixed list", JSON.stringify(await w.list()));
console.log("fixed X retry", code(await w.ops.submit(w.X.actor, w.X.grant, { operationRef: "shared", record: w.cand(20, w.X) })));
console.log("fixed X other request", code(await w.ops.submit(w.X.actor, w.X.grant, { operationRef: "shared", record: w.cand(21, w.X) })));
console.log("fixed owner retry", code(await w.ops.submit(w.c.other.submit.actor, w.c.other.submit.grant, { operationRef: "shared", record: w.cand(10, w.c.other.submit) })));
console.log("fixed owner publish", code(await w.ops.publishHeld(w.c.other.decide.actor, w.c.other.decide.grant, { operationRef: "shared", collectionId: w.c.other.collectionId })));
console.log("fixed X new reference", code(await w.ops.submit(w.X.actor, w.X.grant, { operationRef: "fresh", record: w.cand(22, w.X) })));
console.log("fixed list end", JSON.stringify(await w.list()));
await w.store.close();
