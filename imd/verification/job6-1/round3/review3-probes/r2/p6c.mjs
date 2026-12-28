// Held-entry growth: cost of a held withdrawal and of listHeld as held entries accumulate (any admission.submit holder can add them).
import { F, createMemoryStore, log, setup, fmt } from "./h.mjs";
const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
const runB = await F.publishIntake(store, { operationRef: "inspection-b" });
const pol = F.policy(); await s.c(s.ops.publishPolicy, core.decide, pol, "policy");
const sub = core.submit; const cur = core.decide;
const raw = (m, h, rec, ref) => m(h.actor, h.grant, { operationRef: ref, record: rec });
let n = 0;
for (const target of [1000, 5000, 20000]) {
  const t0 = performance.now();
  while (n < target) { await raw(s.ops.submit, sub, F.candidate({ run: runB, serial: 10 + n }), "spam-" + n); n++; }
  const tAdd = performance.now() - t0;
  const c = F.candidate({ run: runB, serial: 5 });
  const w = F.decisionSet("withdrawn", { run: runB, policy: pol, candidate: c, serial: 5 }).decision;
  let t1 = performance.now(); const r = await raw(s.ops.withdraw, sub, w, "w-" + target); const tW = performance.now() - t1;
  t1 = performance.now(); const l = await s.ops.listHeld(cur.actor, cur.grant, { collectionId: core.collectionId, limit: 10 }); const tL = performance.now() - t1;
  log(`held=${target} add-batch ms=${tAdd.toFixed(0)} withdraw=${r.status} ms=${tW.toFixed(1)} listHeld(limit10)=${l.status} ms=${tL.toFixed(1)}`);
}
