// Operation-reference squatting: a submitter's held request claims a reference an intake run later needs.
import { F, createMemoryStore, log, setup, fmt } from "./h.mjs";
const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
const runB = await F.publishIntake(store, { operationRef: "inspection-b" });
const r = await s.ops.submit(core.submit.actor, core.submit.grant, { operationRef: "inspection-next", record: F.candidate({ run: runB, serial: 3 }) });
log("submitter holds ref 'inspection-next':", JSON.stringify(r));
try { await F.publishIntake(store, { operationRef: "inspection-next" }); log("intake run with that ref: succeeded"); }
catch (e) { log("intake run with that ref failed:", String(e.message ?? e).slice(0, 160)); }
