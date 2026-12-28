import { F, createMemoryStore, call, log, setup, V, exportStore, restoreArchive, createAdmissionOperations } from "./h.mjs";
function sub(scope, keep) { // keep: predicate over (manifestIdx, key)
  const s = structuredClone(scope);
  s.manifests = s.manifests.map((m, i) => ({ ...m, entryKeys: m.entryKeys.filter(k => keep(i, k)) })).filter(m => m.entryKeys.length);
  s.description = "subset " + Math.random(); return s;
}
async function fresh() {
  const store = createMemoryStore(); const s = await setup(store); const run = await F.publishIntake(store);
  const pol = F.policy(); await call(s.ops.publishPolicy, s.C.core.decide, pol, "policy");
  return { store, s, run, pol, core: s.C.core };
}
const keys = scope => scope.manifests.flatMap(m => m.entryKeys);
// Case 1: three overlapping determinations: allow(all13), deny(file-1..6), allow(file-4..13) => file-1..3 still denied
{ const { store, s, run, pol, core } = await fresh();
  const whole = F.determination({ run }).scope; log("entries", keys(whole).join(","));
  const allowAll = F.determination({ run, scope: whole });
  const set = F.decisionSet("core", { run, policy: pol, determination: allowAll });
  await call(s.ops.submit, core.submit, set.candidate, "sub");
  log("allow all:", await call(s.ops.determine, core.determine, allowAll, "a1"));
  log("core:", await call(s.ops.decide, core.decide, set.decision, "core1"));
  const n = k => Number(k.slice(5));
  const deny = F.determination({ run, serial: 2, result: "denied", scope: sub(whole, (i, k) => n(k) <= 6) });
  log("deny 1-6:", await call(s.ops.determine, core.determine, deny, "a2"));
  const allow2 = F.determination({ run, serial: 3, scope: sub(whole, (i, k) => n(k) >= 4) });
  log("allow 4-13:", await call(s.ops.determine, core.determine, allow2, "a3"));
  const view = await V.getArchiveRecord(store, set.archives[0].archiveRecordId);
  log("view latestAccess:", view.latestAccess?.result, "restrictions:", view.accessRestrictions.map(r => r.result + ":" + r.entries.map(e => e.entryKey).join("|")));
  // new core on allow2 scope (4-13) should pass; on whole should fail
  const c2 = F.decisionSet("core", { run, policy: pol, serial: 4, determination: allow2 });
  // allow2 scope is entries 4..13 -> needs partial with exclusions; use partial-like: just test the gate via whole
  const c3 = F.decisionSet("core", { run, policy: pol, serial: 5, determination: allowAll });
  await call(s.ops.submit, core.submit, c3.candidate, "sub5");
  log("new Core on stale whole allowance:", await call(s.ops.decide, core.decide, c3.decision, "core5"));
  // restricted then unknown on last entry
  const restr = F.determination({ run, serial: 6, result: "restricted", scope: sub(whole, (i, k) => n(k) === 13) });
  log("restrict 13:", await call(s.ops.determine, core.determine, restr, "a6"));
  const unk = F.determination({ run, serial: 7, result: "unknown", previous: restr });
  log("unknown 13 (chain):", await call(s.ops.determine, core.determine, unk, "a7"));
  const v2 = await V.getArchiveRecord(store, set.archives[0].archiveRecordId);
  log("view after:", v2.latestAccess?.result, v2.accessRestrictions.map(r => r.result + ":" + r.entries.map(e => e.entryKey).join("|")));
  const srch = await V.searchAdmission(store, { recordType: "access-determination" });
  log("current flags:", srch.items.map(i => i.revisionId.slice(-6) + "=" + i.current).join(" "));
  // determination in another collection over the same entries
  const other = s.C.other;
  const od = F.determination({ run, collection: other, serial: 8, result: "denied", scope: whole });
  log("other collection deny whole:", await call(s.ops.determine, other.determine, od, "o1"));
  const v3 = await V.getArchiveRecord(store, set.archives[0].archiveRecordId);
  log("core view after other-coll deny:", v3.latestAccess?.result, v3.accessRestrictions.length);
  // Can the other collection's curator determine in core? 
  const od2 = F.determination({ run, serial: 9, result: "denied", scope: sub(whole, () => true) }, { authority: { ...F.determination({ run }).authority, actorId: other.curator, capabilityId: other.determine.grant.id } });
  log("other-collection curator determines in Core with own grant:", await call(s.ops.determine, other.determine, od2, "o2"));
  // restore check
  const copy = createMemoryStore(); await restoreArchive(copy, await exportStore(store));
  const rv = await V.getArchiveRecord(copy, set.archives[0].archiveRecordId);
  log("restored view:", rv.latestAccess?.result, rv.accessRestrictions.map(r => r.result + ":" + r.entries.map(e => e.entryKey).join("|")));
  await store.close();
}
// Case 2: complete-intake compact allowance, then deny one entry via entries; then Core via compact
{ const { store, s, run, pol, core } = await fresh();
  const compact = { kind: "complete-intake", description: "All parts.", intake: run.intake, manifest: run.disposition.manifest,
    partsDigest: run.disposition.partsDigest, partCount: run.parts.length, entryCount: run.facts.entries.length };
  const whole = F.determination({ run }).scope;
  const allow = F.determination({ run, scope: compact });
  log("compact allow:", await call(s.ops.determine, core.determine, allow, "a1"));
  const deny = F.determination({ run, serial: 2, result: "denied", scope: sub(whole, (i, k) => k === "file-2") });
  log("deny file-2:", await call(s.ops.determine, core.determine, deny, "a2"));
  const set = F.decisionSet("core", { run, policy: pol, determination: allow });
  set.decision.disposition.core.scope = compact;
  await call(s.ops.submit, core.submit, set.candidate, "sub");
  log("Core via compact after file-2 deny:", await call(s.ops.decide, core.decide, set.decision, "c1"));
  // equivalent entries scope with a first determination: alternate encoding claiming first
  const alt = F.determination({ run, serial: 3, scope: whole });
  log("first entries-encoding allow on same set as compact:", await call(s.ops.determine, core.determine, alt, "a3"));
  await store.close();
}
