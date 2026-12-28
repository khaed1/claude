import { F, createMemoryStore, call, log, setup, exportStore, restoreArchive, createAdmissionOperations } from "./h.mjs";
const S = "Private exception statement Kq77 entry left uninspected by agreement";
for (const mode of ["same-request", "held"]) {
  const store = createMemoryStore();
  const s = await setup(store);
  const { core } = s.C;
  const run = await F.publishIntake(store, { operationRef: "gap-intake", sealedGaps: 1 });
  const [gap] = (await run.readWithheld()).filter(f => f.concern === "incomplete-coverage");
  const set = F.decisionSet("core", { run });
  await call(s.ops.publishPolicy, core.decide, set.policy, "policy");
  await call(s.ops.submit, core.submit, set.candidate, "submit");
  await call(s.ops.determine, core.determine, set.determination, "determine");
  const exc = st => ({ privateIncompleteCoverage: [{ findingId: gap.findingId, findingRevisionId: gap.findingRevisionId, clauseKey: "limited", coverage: "incomplete", statement: st }] });
  if (mode === "same-request") {
    log("D4 S as rationale in same decision:", await call(s.ops.decide, core.decide, { ...set.decision, rationale: S }, "d1", exc(S)));
    log("D4 S uppercase/punct in conditions:", await call(s.ops.decide, core.decide, { ...set.decision, conditions: [S.toUpperCase().replace(/ /g, "-")] }, "d2", exc(S)));
    log("D4 6-word excerpt of S:", await call(s.ops.decide, core.decide, { ...set.decision, rationale: "note: " + S.split(" ").slice(2, 8).join(" ") }, "d3", exc(S)));
    log("D4 5-word excerpt of S (below RUN):", await call(s.ops.decide, core.decide, { ...set.decision, rationale: "note: " + S.split(" ").slice(2, 7).join(" ") }, "d4", exc(S)));
    log("control: clean rationale with exc:", await call(s.ops.decide, core.decide, set.decision, "d5", exc(S)));
  } else {
    log("decide core with exc:", await call(s.ops.decide, core.decide, set.decision, "d1", exc(S)));
    // later records repeating S
    const other = F.decisionSet("declined", { run, policy: set.policy, serial: 5 });
    await call(s.ops.submit, core.submit, other.candidate, "sub5");
    log("D4 held S in later decline rationale:", await call(s.ops.decide, core.decide, { ...other.decision, rationale: S }, "d6"));
    log("D4 held S in later review conclusion:", await call(s.ops.review, core.decide, F.review({ run, policy: set.policy, candidate: other.candidate, serial: 5 }, { assessments: [], conclusion: { recommends: "declined", rationale: S } }), "rv"));
    log("D4 held S in determination statement:", await call(s.ops.determine, core.determine, F.determination({ run, serial: 6, result: "denied" }, { basis: { grounds: ["rights"], statement: S, evidence: set.determination.basis.evidence } }), "det"));
    log("D4 held S in submit by submitter:", await call(s.ops.submit, core.submit, F.candidate({ run, serial: 9 }, { proposedScope: S }), "sub9"));
    const ex = JSON.stringify(await exportStore(store));
    log("export contains S:", ex.includes(S), " contains 'Kq77':", ex.includes("Kq77"));
    // D6
    log("D6 source: identical retry:", await call(s.ops.decide, core.decide, set.decision, "d1", exc(S)));
    log("D6 source: retry w/o field:", await call(s.ops.decide, core.decide, set.decision, "d1"));
    log("D6 source: retry with other statement:", await call(s.ops.decide, core.decide, set.decision, "d1", exc("Different words")));
    const copy = createMemoryStore();
    await restoreArchive(copy, await exportStore(store));
    const ops2 = createAdmissionOperations({ store: copy, authorizer: s.C.authorizer, clock: () => F.AT });
    log("D6 restored: identical retry:", await call(ops2.decide, core.decide, set.decision, "d1", exc(S)));
    log("D6 restored: retry w/o field:", await call(ops2.decide, core.decide, set.decision, "d1"));
    log("D6 restored: retry []:", await call(ops2.decide, core.decide, set.decision, "d1", { privateIncompleteCoverage: [] }));
    log("D6 restored: retry null:", await call(ops2.decide, core.decide, set.decision, "d1", { privateIncompleteCoverage: null }));
    log("D6 restored: retry changed public:", await call(ops2.decide, core.decide, { ...set.decision, rationale: "changed" }, "d1", exc(S)));
    log("D6 restored: non-core d6 (declined was refused) - none");
    // non-core decision with intake: declined decision that succeeded? use a fresh one
    const dz = F.decisionSet("declined", { run, policy: set.policy, serial: 11 });
    log("  submit11 src", await call(s.ops.submit, core.submit, dz.candidate, "sub11"));
    log("  decline11 src", await call(s.ops.decide, core.decide, dz.decision, "d11"));
    const copy2 = createMemoryStore();
    await restoreArchive(copy2, await exportStore(store));
    const ops3 = createAdmissionOperations({ store: copy2, authorizer: s.C.authorizer, clock: () => F.AT });
    log("D6 restored non-core: identical:", await call(ops3.decide, core.decide, dz.decision, "d11"));
    log("D6 restored non-core: with []:", await call(ops3.decide, core.decide, dz.decision, "d11", { privateIncompleteCoverage: [] }));
    log("D6 restored non-core: with exc:", await call(ops3.decide, core.decide, dz.decision, "d11", exc(S)));
    log("D6 restored: other actor same ref:", await call(ops3.decide, core.submit, dz.decision, "d11"));
  }
  await store.close();
}
