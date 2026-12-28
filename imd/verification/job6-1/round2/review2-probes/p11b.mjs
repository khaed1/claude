// F4 link forgery on restore: edit an export's Core record links and re-digest.
import { F, W, createMemoryStore, log, setup, exportStore, restoreArchive } from "./h.mjs";
const { canonicalDigest } = await import(W + "/dist/persistence/jcs.js");
const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
const run = await F.publishIntake(store);
const reg = F.decisionSet("registry", { run });
await s.c(s.ops.publishPolicy, core.decide, reg.policy, "policy");
await s.c(s.ops.submit, core.submit, reg.candidate, "submit");
log("registry:", await s.c(s.ops.decide, core.decide, reg.decision, "reg"));
const later = F.decisionSet("superseded", { run, policy: reg.policy, candidate: reg.candidate, serial: 2, prior: reg.decision, replacement: "core" });
await s.c(s.ops.determine, core.determine, later.determination, "det");
log("superseded -> core:", await s.c(s.ops.decide, core.decide, later.decision, "core"));
const { admissionHistory } = await import(W + "/dist/persistence/admission-archive.js");
const contents = await restoreArchive(createMemoryStore(), await exportStore(store));
function replay(edit) {
  const { revisions, operations } = structuredClone(contents);
  const row = revisions.find(r => r.revisionId === later.archives[0].revisionId);
  edit(row.record); row.sha256 = canonicalDigest(row.record);
  const verify = admissionHistory(revisions);
  for (const op of operations) {
    try { verify(op, revisions.filter(r => r.operationRef === op.operationRef)); }
    catch (e) { return "refused at " + op.operationRef + " (" + e.code + ")"; }
  }
  return "ACCEPTED by admissionHistory";
}
log("control:", replay(() => {}));
log("drop earlier-record link:", replay(r => { r.links = []; }));
log("add forged dual-representation link (outcome core):", replay(r => { r.links = [...r.links, { relation: "dual-representation", archiveClass: "historical-registry", archiveRecord: r.links[0].archiveRecord }]; }));
const { validateAdmissionRecord } = await import(W + "/dist/contracts/canonical/admission.js");
const rec = structuredClone(contents.revisions.find(r => r.revisionId === later.archives[0].revisionId).record);
rec.links = [...rec.links, { relation: "dual-representation", archiveClass: "historical-registry", archiveRecord: rec.links[0].archiveRecord }];
const v = validateAdmissionRecord(rec);
log("schema accepts forged dual link:", v.valid, v.valid ? "" : JSON.stringify(v.errors?.[0]));
