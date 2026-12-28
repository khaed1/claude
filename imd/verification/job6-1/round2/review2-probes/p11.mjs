import { F, createMemoryStore, call, log, setup, V } from "./h.mjs";
const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
const run = await F.publishIntake(store);
const reg = F.decisionSet("registry", { run });
await s.c(s.ops.publishPolicy, core.decide, reg.policy, "policy");
await s.c(s.ops.submit, core.submit, reg.candidate, "submit");
log("registry:", await s.c(s.ops.decide, core.decide, reg.decision, "reg"));
const later = F.decisionSet("superseded", { run, policy: reg.policy, candidate: reg.candidate, serial: 2, prior: reg.decision, replacement: "core" });
await s.c(s.ops.determine, core.determine, later.determination, "det");
log("superseded -> core:", await s.c(s.ops.decide, core.decide, later.decision, "core"));
const coreRec = later.archives[0];
const stored = await store.read(async r => (await r.revision(coreRec.revisionId)).record);
log("new Core record links:", JSON.stringify(stored.links));
// try to add an earlier-record link manually: archiveEffectsOf derives records, so a caller cannot.
const v = await V.getArchiveRecord(store, reg.archives[0].archiveRecordId);
log("registry view links:", v.links.items.length, "decision", JSON.stringify(v.decision));
await store.close();
