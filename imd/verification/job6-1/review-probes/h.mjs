// Shared probe harness (reviewer scratch; not part of the commit).
export const W = "/tmp/claude-0/s/737402252396/scratchpad/j61/wt/review";
export const F = await import(W + "/test/support/admission/fixtures.mjs");
export const { createAdmissionOperations } = await import(W + "/dist/persistence/admission-operations.js");
export const { createAdmissionCuration } = await import(W + "/dist/persistence/admission-curation.js");
export const { createAuthorizer } = await import(W + "/dist/persistence/authz.js");
export const { createMemoryStore } = await import(W + "/dist/persistence/memory-store.js");
export const { createArchiveService, restoreArchive, writeArchiveDir } = await import(W + "/dist/persistence/export.js");
export const V = await import(W + "/dist/admission/views.js");
export const fakeT = () => { const fns = []; return { after: f => fns.push(f), close: async () => { for (const f of fns) await f(); } }; };
export const log = (...a) => console.log(...a);
export async function call(method, handle, record, operationRef, extra = {}) {
  const r = await method(handle.actor, handle.grant, { operationRef, record, ...extra });
  return r.status === "succeeded" ? (r.replayed ? "succeeded(replayed)" : "succeeded") : `${r.status}/${r.error?.code}`;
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
  return { C, options, ops: createAdmissionOperations(options) };
}
