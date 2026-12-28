// Shared probe harness for review2 (reviewer scratch; not part of the commit).
export const W = "<scratch>";
export const F = await import(W + "/test/support/admission/fixtures.mjs");
export const { createAdmissionOperations } = await import(W + "/dist/persistence/admission-operations.js");
export const { createAuthorizer } = await import(W + "/dist/persistence/authz.js");
export const { createMemoryStore } = await import(W + "/dist/persistence/memory-store.js");
export const { createArchiveService, restoreArchive, writeArchiveDir } = await import(W + "/dist/persistence/export.js");
export const V = await import(W + "/dist/admission/views.js");
export const log = (...a) => console.log(...a);
// Curator registry for auto-publishing held submissions: collectionId -> handle
export const curatorsFor = new Map();
export let lastHeld = null;
export function fmt(r) {
  if (r.status === "received") return "received";
  return r.status === "succeeded" ? (r.replayed ? "succeeded(replayed)" : "succeeded") : `${r.status}/${r.error?.code}`;
}
/** Call; if held, publish with the collection curator (or `publisher`) and report both. */
export async function call(method, handle, record, operationRef, extra = {}, { ops, publisher } = {}) {
  const r = await method(handle.actor, handle.grant, { operationRef, record, ...extra });
  if (r.status !== "received") return fmt(r);
  lastHeld = operationRef;
  const cur = publisher ?? curatorsFor.get(record.collectionId);
  if (!cur || !ops) return "received";
  const p = await ops.publishHeld(cur.actor, cur.grant, { operationRef, collectionId: record.collectionId });
  return "received->publish:" + fmt(p);
}
export async function exportStore(store) {
  const actor = { id: "exporter" };
  const grant = { id: "export", actorId: actor.id, recordTypes: "*", actions: ["archive.export"] };
  const api = createArchiveService({ store, authorizer: createAuthorizer([grant]), clock: () => F.AT });
  const r = await api.exportArchive(actor, grant);
  if (r.status !== "succeeded") throw new Error(JSON.stringify(r));
  return r.archive;
}
export async function setup(store, { clock = () => F.AT } = {}) {
  const C = F.collections();
  const options = { store, authorizer: C.authorizer, clock };
  const ops = createAdmissionOperations(options);
  curatorsFor.set(C.core.collectionId, C.core.decide);
  curatorsFor.set(C.other.collectionId, C.other.decide);
  // bind ops into call
  const c = (m, h, r, ref, extra = {}, o = {}) => call(m, h, r, ref, extra, { ops, ...o });
  return { C, options, ops, c };
}
