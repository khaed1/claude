// F2: does the sealed-gap exception need anything beyond the ordinary permits-incomplete-coverage clause?
import { F, createMemoryStore, log, setup } from "./h.mjs";
for (const withClause of [true, false]) {
  const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
  const run = await F.publishIntake(store, { operationRef: "gap-intake", sealedGaps: 1 });
  const [gap] = (await run.readWithheld()).filter(f => f.concern === "incomplete-coverage");
  const pol = withClause ? F.policy() : F.policy({}, { clauses: F.policy().clauses.filter(c => c.kind !== "permits-incomplete-coverage") });
  const set = F.decisionSet("core", { run, policy: pol });
  await s.c(s.ops.publishPolicy, core.decide, pol, "policy");
  await s.c(s.ops.submit, core.submit, set.candidate, "submit");
  await s.c(s.ops.determine, core.determine, set.determination, "det");
  const exc = [{ findingId: gap.findingId, findingRevisionId: gap.findingRevisionId, clauseKey: "limited", coverage: "incomplete", statement: "Private." }];
  log(`policy has permits-incomplete-coverage=${withClause}: Core with sealed gap + private exception ->`, await s.c(s.ops.decide, core.decide, set.decision, "core", { privateIncompleteCoverage: exc }));
  await store.close();
}
