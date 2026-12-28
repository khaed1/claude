// F6 re-run and new held-submission channels.
import { F, createMemoryStore, log, setup, exportStore, restoreArchive, createAdmissionOperations, fmt } from "./h.mjs";
const X = "Hidden loader calls evil.example payload 9f8e7d6c5b4a";
const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
await F.publishIntake(store, { operationRef: "inspection-a", sealed: X });
const runB = await F.publishIntake(store, { operationRef: "inspection-b" });
const pol = F.policy(); await s.c(s.ops.publishPolicy, core.decide, pol, "policy");
const sub = core.submit; const cur = core.decide;
const raw = (m, h, rec, ref, extra = {}) => m(h.actor, h.grant, { operationRef: ref, record: rec, ...extra });
const dirty = F.candidate({ run: runB, serial: 2 }, { proposedScope: X });
const clean = F.candidate({ run: runB, serial: 3 }, { proposedScope: "harmless scope" });
// 1. replies and timing
const r1 = await raw(s.ops.submit, sub, dirty, "dirty"); const r2 = await raw(s.ops.submit, sub, clean, "clean");
log("1 replies:", JSON.stringify(r1), JSON.stringify(r2));
// timing over many fresh refs
async function timeIt(rec, base, n = 200) { const t0 = performance.now(); for (let i = 0; i < n; i++) await raw(s.ops.submit, sub, rec, base + i); return ((performance.now() - t0) / n).toFixed(3); }
log("1 mean ms/submit dirty vs clean:", await timeIt(dirty, "td"), await timeIt(clean, "tc"), await timeIt(dirty, "td2"), await timeIt(clean, "tc2"));
// 2. status before publish
log("2 status dirty/clean before:", (await s.ops.status("dirty")).status, (await s.ops.status("clean")).status);
// 3. curator publishes both
log("3 publish dirty:", fmt(await s.ops.publishHeld(cur.actor, cur.grant, { operationRef: "dirty", collectionId: core.collectionId })));
log("3 publish clean:", fmt(await s.ops.publishHeld(cur.actor, cur.grant, { operationRef: "clean", collectionId: core.collectionId })));
log("3 status dirty/clean after:", (await s.ops.status("dirty")).status, (await s.ops.status("clean")).status);
log("3 submitter retries:", JSON.stringify(await raw(s.ops.submit, sub, dirty, "dirty")), JSON.stringify(await raw(s.ops.submit, sub, clean, "clean")));
// 4. ref reuse by submitter with different request
log("4 dirty ref with other body:", fmt(await raw(s.ops.submit, sub, clean, "dirty")), "| clean ref other body:", fmt(await raw(s.ops.submit, sub, dirty, "clean")));
// 5. withdraw-of-held, for dirty (still held) and clean (published)
const wd = F.decisionSet("withdrawn", { run: runB, policy: pol, candidate: dirty, serial: 2 }).decision;
const wc = F.decisionSet("withdrawn", { run: runB, policy: pol, candidate: clean, serial: 3 }).decision;
log("5 withdraw held dirty:", JSON.stringify(await raw(s.ops.withdraw, sub, wd, "w-dirty")), "withdraw published clean:", JSON.stringify(await raw(s.ops.withdraw, sub, wc, "w-clean")));
const list = await s.ops.listHeld(cur.actor, cur.grant, { collectionId: core.collectionId, limit: 500 });
log("5 listHeld states:", list.items.filter(i => !/^t[dc]/.test(i.operationRef)).map(i => i.operationRef + "=" + i.state).join(" "), "total", list.items.length, "next", list.nextCursor);
log("5 publish w-clean:", fmt(await s.ops.publishHeld(cur.actor, cur.grant, { operationRef: "w-clean", collectionId: core.collectionId })));
// 6. curator-op errors: unknown ref vs held ref in other collection vs wrong collection
const other = s.C.other;
log("6 publish unknown ref:", fmt(await s.ops.publishHeld(cur.actor, cur.grant, { operationRef: "nope", collectionId: core.collectionId })));
log("6 publish with other-collection curator:", fmt(await s.ops.publishHeld(other.decide.actor, other.decide.grant, { operationRef: "clean", collectionId: other.collectionId })));
log("6 submitter calls listHeld:", fmt(await s.ops.listHeld(sub.actor, sub.grant, { collectionId: core.collectionId })));
log("6 submitter calls publishHeld:", fmt(await s.ops.publishHeld(sub.actor, sub.grant, { operationRef: "dirty", collectionId: core.collectionId })));
log("6 determine-grant calls publishHeld:", fmt(await s.ops.publishHeld(core.determine.actor, core.determine.grant, { operationRef: "dirty", collectionId: core.collectionId })));
// 7. submitter reusing an intake operation ref, or a curator's ref
log("7 submitter uses intake ref 'inspection-a':", fmt(await raw(s.ops.submit, sub, F.candidate({ run: runB, serial: 9 }), "inspection-a")));
log("7 submitter uses curator ref 'policy':", fmt(await raw(s.ops.submit, sub, F.candidate({ run: runB, serial: 9 }), "policy")));
// 8. export/restore: held entries dropped; retry of published 'clean' after restore
const copy = createMemoryStore(); await restoreArchive(copy, await exportStore(store));
const ops2 = createAdmissionOperations({ store: copy, authorizer: s.C.authorizer, clock: () => F.AT });
log("8 after restore, retry published 'clean':", fmt(await raw(ops2.submit, sub, clean, "clean")), "| retry held 'dirty':", fmt(await raw(ops2.submit, sub, dirty, "dirty")));
const l2 = await ops2.listHeld(cur.actor, cur.grant, { collectionId: core.collectionId, limit: 500 });
log("8 restored listHeld count:", l2.items.length, l2.items.map(i => i.operationRef).join(","));
// 9. counts unaffected by held entries
log("9 counts:", JSON.stringify(await store.read(r => r.counts())));
await store.close();
