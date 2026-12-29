// Held submissions: N2 withdrawal targeting, F3 at publication, N5 reference namespace, N3 grant recheck.
import { F, setup, intakeWith, baseFiles, by, selfRecusal, variant, log, asActor, fmt, createMemoryStore,
  createArchiveService, restoreArchive, createAuthorizer } from "./h3.mjs";
let now = F.AT;
const st = createMemoryStore();
const s = setup(st, { clock: () => now });
const P = await intakeWith(st, "inspection-p", baseFiles());
const set1 = F.decisionSet("core", { run: P, collection: s.other });
log("policy", await s.c(s.cur.publishPolicy, s.h.A, set1.policy, "policy"));
const sb = s.h.sb, sc = s.h.sc;
const mk = (serial, h, desc = "cand " + serial) => variant(s, P, serial, desc, { submittedBy: by(h) });
const withdrawal = (cand, h, serial) => {
  const d = F.decisionSet("withdrawn", { collection: s.other, serial, policy: set1.policy, candidate: cand }).decision;
  return { ...d, authority: { ...d.authority, actorId: h.actor.id, capabilityId: h.grant.id } };
};
const raw = (m, h, record, ref, extra = {}) => m(h.actor, h.grant, { operationRef: ref, record, ...extra }).then(fmt);
const pub = ref => s.ops.publishHeld(s.h.publisher.actor, s.h.publisher.grant, { operationRef: ref, collectionId: s.other.collectionId }).then(fmt);
const states = async () => (await s.ops.listHeld(s.h.publisher.actor, s.h.publisher.grant, { collectionId: s.other.collectionId, limit: 500 }))
  .items.map(i => `${i.operationRef}:${i.state}${i.withdraws ? "(w " + i.withdraws + ")" : ""}`).join(" ");

// N2: same revision held twice by sb, and once by sc (same revision id!).
const x = mk(10, sb);
log("N2 sb holds x twice:", await raw(s.ops.submit, sb, x, "x-1"), await raw(s.ops.submit, sb, x, "x-2"));
const xc = { ...x, submittedBy: by(sc) };
log("N2 sc holds a copy of x's revision id:", await raw(s.ops.submit, sc, xc, "x-c"));
log("N2 sb withdraws held x:", await raw(s.ops.withdraw, sb, withdrawal(x, sb, 11), "wx"));
log("N2 states:", await states());
log("N2 publish x-1 / x-2 (closed):", await pub("x-1"), await pub("x-2"));
log("N2 publish sc's copy x-c:", await pub("x-c"));
// Withdrawal by a third party of a published candidate
const y = mk(20, sb);
log("y published:", await s.c(s.cur.submit, sb, y, "y"));
log("sc withdraws sb's y (held):", await raw(s.ops.withdraw, sc, withdrawal(y, sc, 21), "wy-sc"), "publish:", await pub("wy-sc"));
// F3 at publication: withdrawal received before a curator decision, published after it
const wy = withdrawal(y, sb, 22);
log("sb withdraws y (held):", await raw(s.ops.withdraw, sb, wy, "wy"));
const ctx = { collection: s.other, policy: set1.policy, candidate: y };
log("B defers y:", await s.c(s.ops.decide, s.h.B, asActor(F.decisionSet("deferred", { ...ctx, serial: 23 }).decision, s.h.B), "defer-y"));
log("publish held withdrawal after decision:", await pub("wy"));
// Withdrawal named revision becomes published after withdrawal was held
const z = mk(30, sb);
log("z held:", await raw(s.ops.submit, sb, z, "z"));
log("z published:", await pub("z"));
log("sb withdraws published z:", await raw(s.ops.withdraw, sb, withdrawal(z, sb, 31), "wz"), "publish:", await pub("wz"));

// N5: collisions
const q = mk(40, sb);
log("N5 sb holds q under 'shared':", await raw(s.ops.submit, sb, q, "shared"));
log("N5 sc uses held 'shared' for own request:", await raw(s.ops.submit, sc, { ...mk(41, sc) }, "shared"));
log("N5 sc retries sb's exact body under 'shared' (identity differs):", await raw(s.ops.submit, sc, { ...q, submittedBy: by(sc) }, "shared"));
log("N5 sb hold 'y' (ref of a published op of sb, different body):", await raw(s.ops.submit, sb, mk(42, sb), "y"));
log("N5 sc hold 'y' (ref of sb's published op):", await raw(s.ops.submit, sc, mk(43, sc), "y"));
log("N5 sc hold 'policy' (curator's ref):", await raw(s.ops.submit, sc, mk(44, sc), "policy"));
log("N5 curator A (own submit grant) directly submits under held ref 'shared':", await raw(s.cur.submit, s.h.ASubmit, mk(45, s.h.ASubmit), "shared"));
log("N5 publish sb's 'shared' now:", await pub("shared"));
log("N5 sb retry 'shared':", await raw(s.ops.submit, sb, q, "shared"));
log("N5 status('shared'):", (await s.ops.status("shared")).status);
// N3: grant expires between hold and publish; grant without capabilityId use
const exp = { ...s.other.submit.grant, actorId: "submitter-e", id: "submit-e", expiresAt: "2026-03-01T11:00:00.000Z" };
const exp2 = { ...s.other.submit.grant, actorId: "submitter-e", id: "submit-e2" };
const s2 = setup(st, { clock: () => now, extraGrants: [exp, exp2] });
const he = { actor: { id: "submitter-e" }, grant: exp };
const e1 = variant(s2, P, 50, "e1", { submittedBy: by(he) });
log("N3 hold under expiring grant:", fmt(await s2.ops.submit(he.actor, he.grant, { operationRef: "e1", record: e1 })));
now = "2026-03-01T12:00:00.000Z";
log("N3 publish after expiry while the actor holds another valid submit grant:",
  fmt(await s2.ops.publishHeld(s2.h.publisher.actor, s2.h.publisher.grant, { operationRef: "e1", collectionId: s2.other.collectionId })));
now = F.AT;
// Restore: retries after restore
const ex = createArchiveService({ store: st, authorizer: createAuthorizer([{ id: "export", actorId: "exporter", recordTypes: "*", actions: ["archive.export"] }]), clock: () => F.AT });


// Restore: held lost; retries
{
  const g = { id: "export", actorId: "exporter", recordTypes: "*", actions: ["archive.export"] };
  const api = createArchiveService({ store: st, authorizer: createAuthorizer([g]), clock: () => F.AT });
  const r = await api.exportArchive({ id: "exporter" }, g);
  const copy = createMemoryStore(); await restoreArchive(copy, r.archive);
  const t = setup(copy, { clock: () => F.AT });
  const r1 = await t.ops.submit(t.h.sb.actor, t.h.sb.grant, { operationRef: "z", record: z });
  const r2 = await t.ops.submit(t.h.sb.actor, t.h.sb.grant, { operationRef: "x-1", record: x });
  log("restore: sb retries published 'z':", fmt(r1), "| retries withdrawn-held 'x-1':", fmt(r2));
  const l = await t.ops.listHeld(t.h.publisher.actor, t.h.publisher.grant, { collectionId: t.other.collectionId });
  log("restore: held after retries:", l.items.map(i => i.operationRef + ":" + i.state).join(" "));
  log("restore: publish re-held x-1 (was withdrawn before restore):", fmt(await t.ops.publishHeld(t.h.publisher.actor, t.h.publisher.grant, { operationRef: "x-1", collectionId: t.other.collectionId })));
}
