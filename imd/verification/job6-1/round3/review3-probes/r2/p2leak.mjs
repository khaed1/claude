// F2: is the public store (export) structurally identical with vs without a sealed gap, before release?
import { F, createMemoryStore, log, setup, V, exportStore } from "./h.mjs";
async function build(withGap) {
  const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
  const run = await F.publishIntake(store, { operationRef: "gap-intake", sealedGaps: withGap ? 1 : 0 });
  const gaps = (await run.readWithheld()).filter(f => f.concern === "incomplete-coverage");
  const set = F.decisionSet("core", { run });
  await s.c(s.ops.publishPolicy, core.decide, set.policy, "policy");
  await s.c(s.ops.submit, core.submit, set.candidate, "submit");
  await s.c(s.ops.determine, core.determine, set.determination, "det");
  const exc = gaps.map(gap => ({ findingId: gap.findingId, findingRevisionId: gap.findingRevisionId, clauseKey: "limited", coverage: "incomplete", statement: "Private." }));
  log("core", withGap, await s.c(s.ops.decide, core.decide, set.decision, "core", withGap ? { privateIncompleteCoverage: exc } : {}));
  const ex = await exportStore(store);
  const view = await V.getArchiveRecord(store, set.archives[0].archiveRecordId, { asOf: F.AT });
  const st = await s.ops.status("core");
  return { ex, view, st };
}
const a = await build(true), b = await build(false);
const norm = x => JSON.stringify(x).replace(/urn:tessera:[a-z-]+:[0-9a-f-]{36}/g, "ID").replace(/[0-9a-f]{64}/g, "H");
log("export equal (ids normalized):", norm(a.ex) === norm(b.ex));
if (norm(a.ex) !== norm(b.ex)) {
  const A = norm(a.ex), B = norm(b.ex); let i = 0; while (A[i] === B[i]) i++;
  log("first diff at", i, "\nA:", A.slice(i - 300, i + 200), "\nB:", B.slice(i - 300, i + 200));
}
log("view equal:", norm({ ...a.view, freshness: 0 }) === norm({ ...b.view, freshness: 0 }));
log("status equal:", norm(a.st) === norm(b.st));
