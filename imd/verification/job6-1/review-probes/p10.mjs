import { F, createMemoryStore, call, log, setup } from "./h.mjs";
const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
const pol = F.policy(); await call(s.ops.publishPolicy, core.decide, pol, "policy");
// concurrency
const run0 = await F.publishIntake(store, { operationRef: "i0" });
const a = F.decisionSet("declined", { run: run0, policy: pol, serial: 2 });
await call(s.ops.submit, core.submit, a.candidate, "sub2");
const b = structuredClone(a.decision); b.decisionId = F.id("admission-decision", 555); b.revisionId = F.rev(555); b.rationale = "Other.";
const res = await Promise.all([s.ops.decide(core.decide.actor, core.decide.grant, { operationRef: "c1", record: a.decision }),
  s.ops.decide(core.decide.actor, core.decide.grant, { operationRef: "c2", record: b })]);
log("concurrent:", res.map(r => r.status + "/" + (r.error?.code ?? "")).join(" "));
let serial = 10;
for (const target of [10, 40, 80]) {
  while (serial < 10 + target) { await F.publishIntake(store, { operationRef: "i" + serial, sealed: "Sealed detail number " + serial + " with several words" }); serial++; }
  const set = F.decisionSet("declined", { run: run0, policy: pol, serial: 100000 + serial });
  await call(s.ops.submit, core.submit, set.candidate, "sub" + serial);
  const t0 = performance.now();
  const r = await call(s.ops.decide, core.decide, set.decision, "dec" + serial);
  const counts = await store.read(r => r.counts());
  log(`intakes=${target} revisions=${counts.revisions} decide=${r} ms=${(performance.now() - t0).toFixed(0)}`);
}
await store.close();
