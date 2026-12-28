const api = await import("tessera/persistence");
const ops = Object.keys(api).filter(k => /dmission|rchive|Record/.test(k));
console.log("index admission-ish exports:", ops.join(","));
const o = api.createAdmissionOperations({ store: api.createMemoryStore(), authorizer: api.createAuthorizer([]) });
console.log("ops methods:", Object.keys(o).join(","));
for (const p of ["tessera/dist/persistence/admission-store.js", "tessera/dist/persistence/admission-ledger.js", "tessera/dist/persistence/admission-private.js",
  "tessera/dist/persistence/intake-state.js", "tessera/dist/persistence/export.js", "tessera/contracts", "tessera/intake", "tessera/dist/admission/views.js"]) {
  try { const m = await import(p); console.log("IMPORTABLE", p, Object.keys(m).filter(k => /append|admission|restore|claim|bind|Writer/i.test(k)).join(",")); }
  catch (e) { console.log("blocked ", p, e.code); }
}
const intake = await import("tessera/intake"); console.log("intake exports:", Object.keys(intake).join(","));
const contracts = await import("tessera/contracts"); console.log("contracts admission exports:", Object.keys(contracts).filter(k => /dmission/i.test(k)).join(","));
// anything on public index giving a raw tx writer for admission?
const store = api.createMemoryStore();
await store.transact(async tx => { console.log("tx keys:", Object.keys(tx).join(",")); });
