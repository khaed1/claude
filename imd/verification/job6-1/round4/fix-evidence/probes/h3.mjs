// Review-3 probe harness (reviewer scratch; not part of the commit).
import assert from "node:assert/strict";
export const W = "<scratch>";
export const F = await import(W + "/test/support/admission/fixtures.mjs");
const { readAdmissionIntake } = await import(W + "/dist/admission/intake.js");
const { canonicalIntakeRequest, intakeRequestDigest } = await import(W + "/dist/intake/identity.js");
const { projectIntake } = await import(W + "/dist/intake/projection.js");
const { createIntakePublication } = await import(W + "/dist/intake/publication.js");
const { claimIntake } = await import(W + "/dist/persistence/intake-state.js");
export const { canonicalDigest } = await import(W + "/dist/persistence/jcs.js");
export const { createAdmissionOperations } = await import(W + "/dist/persistence/admission-operations.js");
export const { createAdmissionCuration } = await import(W + "/dist/persistence/admission-curation.js");
export const { createAuthorizer } = await import(W + "/dist/persistence/authz.js");
export const { createMemoryStore } = await import(W + "/dist/persistence/memory-store.js");
export const { createArchiveService, restoreArchive } = await import(W + "/dist/persistence/export.js");
export const log = (...a) => console.log(...a);
export const fmt = r => r.status === "received" ? "received" :
  r.status === "succeeded" ? (r.replayed ? "succeeded(replayed)" : "succeeded") : `${r.status}/${r.error?.code}`;

/** Default fixture files: input-i.pkl, size i+1, sha canonicalDigest(i). */
export const baseFiles = (count = 13) => Array.from({ length: count }, (_, i) =>
  ({ path: `input-${i}.pkl`, size: i + 1, sha256: canonicalDigest(i), findings: [], incomplete: false }));

/** Publish an accepted intake run with exactly `files` (no seals). */
export async function intakeWith(store, operationRef, files, maxRecordBytes = 2400) {
  const actor = { id: "inspector" };
  const grant = { id: "inspect", actorId: actor.id, recordTypes: "*", actions: ["intake.run", "intake.release"] };
  const authorizer = createAuthorizer([grant]);
  const request = { path: "inputs", scannerVersion: "scanner-1", policyDigest: canonicalDigest("policy") };
  const projection = projectIntake({ ...request, operationRef, timestamp: F.AT, outcome: "observed",
    files: structuredClone(files) }, { maxRecordBytes });
  assert.equal(projection.overflow, false);
  const [, first, disposition] = projection.publicRecords;
  const parts = [first, ...(projection.continuations ?? [])];
  const identity = { actorId: actor.id, capabilityId: grant.id };
  const requestDigest = intakeRequestDigest(canonicalIntakeRequest("intake.run", identity, request));
  const lease = await store.transact(async tx => {
    await claimIntake(tx, { operationRef, requestDigest, at: F.AT });
    return claimIntake.lease.acquire(tx, { operationRef, requestDigest, at: F.AT, owner: "w" });
  });
  const publication = createIntakePublication({ store, authorizer, clock: () => F.AT });
  const result = await publication.publish(actor, grant, { ...request, operationRef, projection, owner: "w", fence: lease.lease.fence });
  assert.equal(result.status, "succeeded", JSON.stringify(result.error));
  const facts = await store.transact(tx => readAdmissionIntake(tx, disposition.revisionId));
  return { operationRef, disposition, parts, facts: { ...facts, findings: facts.findings ?? [] },
    intake: { intakeId: facts.intakeId, intakeRevisionId: facts.intakeRevisionId } };
}

/** Collection "other": curators A (configured), B, C, publisher; submitters. */
export function setup(store, { clock = () => F.AT, extraGrants = [] } = {}) {
  const { core, other, admission, grants } = F.collections();
  const h = { A: other.decide };
  for (const actorId of ["B", "C", "publisher"]) {
    const grant = { ...other.decide.grant, actorId, id: actorId + "-other-grant" };
    grants.push(grant); admission.collections[0].curators.push(actorId);
    h[actorId] = { actor: { id: actorId }, grant };
  }
  const aSubmit = { ...other.submit.grant, actorId: other.curator, id: "a-submit" };
  grants.push(aSubmit); h.ASubmit = { actor: other.decide.actor, grant: aSubmit };
  for (const name of ["sb", "sc"]) {
    const g = { ...other.submit.grant, actorId: "submitter-" + name, id: "submit-" + name };
    grants.push(g); h[name] = { actor: { id: g.actorId }, grant: g };
  }
  for (const g of extraGrants) grants.push(g);
  const options = { store, authorizer: createAuthorizer(grants, admission), clock };
  const ops = createAdmissionOperations(options);
  const cur = createAdmissionCuration(options);
  const A = other.curator;
  /** call; when held and autopublish, publisher publishes. */
  async function c(method, handle, record, operationRef, { publish = true, extra = {} } = {}) {
    const r = await method(handle.actor, handle.grant, { operationRef, record, ...extra });
    if (r.status !== "received" || !publish) return fmt(r);
    const p = await ops.publishHeld(h.publisher.actor, h.publisher.grant, { operationRef, collectionId: record.collectionId });
    return "received->" + fmt(p);
  }
  return { core, other, A, h, ops, cur, c, options, grants, admission };
}
export const by = (handle, action = "admission.submit") =>
  ({ actorId: handle.actor.id, capabilityId: handle.grant.id, action, basis: "Collection charter." });
export const asActor = (record, handle) =>
  ({ ...record, authority: { ...record.authority, actorId: handle.actor.id, capabilityId: handle.grant.id } });
export const selfRecusal = (ctx, serial, recorder) => F.review({ ...ctx, serial }, {
  assessments: [], reviewers: [{ actorId: "panel" }], recordedBy: { actorId: recorder, basis: "Collection charter." },
  recusals: [{ actorId: recorder, conflict: "Publisher employee.", scope: "This model.", replacement: { kind: "pending" } }] });
export const designation = (ctx, serial, recorder, recused, designee) => F.review({ ...ctx, serial }, {
  assessments: [], reviewers: [{ actorId: recorder }], recordedBy: { actorId: recorder, basis: "Collection charter." },
  recusals: [{ actorId: recused, conflict: "Publisher employee.", scope: "This model.",
    replacement: { kind: "designated", actorId: designee, process: "Collection charter." } }] });
export const assessBy = (ctx, serial, actorId) => F.assessment({ ...ctx, serial }, { assessedBy: { actorId, basis: "Collection charter." } });
export const variant = (s, run, serial, description, changes = {}) => F.candidate({ run, collection: s.other, serial },
  { subject: { kind: "unresolved", description }, ...changes });
