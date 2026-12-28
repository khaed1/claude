// F10 / F11 / F12 re-run: time fields, short sealed details, id-shaped seals.
import { F, createMemoryStore, log, setup, exportStore } from "./h.mjs";
async function trial(label, sealed, mutate, { clock } = {}) {
  const store = createMemoryStore(); const s = await setup(store, clock ? { clock } : {}); const { core } = s.C;
  if (sealed) await F.publishIntake(store, { operationRef: "inspection-a", sealed });
  const runB = await F.publishIntake(store, { operationRef: "inspection-b" });
  const pol = F.policy(); await s.c(s.ops.publishPolicy, core.decide, pol, "policy");
  const set = F.decisionSet("declined", { run: runB, policy: pol, serial: 3 });
  await s.c(s.ops.submit, core.submit, set.candidate, "sub");
  const d = structuredClone(set.decision); mutate(d);
  const r = await s.c(s.ops.decide, core.decide, d, "dec");
  const ex = JSON.stringify(await exportStore(store));
  log(label.padEnd(70), r, typeof sealed === "string" ? "export-has-seal:" + ex.includes(sealed) : "");
  await store.close();
}
const T_PAST = "2025-06-30T08:04:27.913Z", T_FUT = "2037-06-30T08:04:27.913Z";
await trial("control (no seal, unmodified)", null, () => {});
await trial("control (seal os.system, unmodified)", "os.system", () => {});
await trial("F10 past timestamp seal in rationale", T_PAST, d => { d.rationale = T_PAST; });
await trial("F10 past timestamp seal as decidedAt (earlier than clock)", T_PAST, d => { d.decidedAt = T_PAST; });
await trial("F10 future timestamp seal as decidedAt", T_FUT, d => { d.decidedAt = T_FUT; });
await trial("F10 seal equals operation clock, decidedAt = clock", F.AT, d => { d.decidedAt = F.AT; });
await trial("F10 seal equals operation clock, in rationale", F.AT, d => { d.rationale = "At " + F.AT + "."; });
await trial("F11 short seal 'os.system' vs 'The loader calls os.system'", "os.system", d => { d.rationale = "The loader calls os.system at import."; });
await trial("F11 short seal 'os.system' vs 'OS: System notes'", "os.system", d => { d.rationale = "OS: System notes recorded."; });
await trial("F11 short seal 'os.system' vs 'those systems'", "os.system", d => { d.rationale = "Those systems were noted."; });
await trial("F11 seal 'eval' vs 'evaluation of eval results'", "eval", d => { d.rationale = "An eval was run."; });
await trial("F12 5-word excerpt of 6+ word seal", "Hidden loader calls evil example payload zz", d => { d.rationale = "calls evil example payload zz"; });
await trial("F12 paraphrase", "Hidden loader calls evil example payload", d => { d.rationale = "A concealed loader invokes a malicious sample."; });
await trial("id-shaped seal as decisionId", "urn:tessera:admission-decision:00000000-0000-4000-8000-000000003109", d => {});
