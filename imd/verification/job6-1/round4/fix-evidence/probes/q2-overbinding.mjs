// Over-binding: can a submitter extend a curator's recusal (and the pending-replacement freeze)
// to an unrelated package by publishing one bridging candidate?
import { F, setup, intakeWith, baseFiles, by, selfRecusal, assessBy, variant, log, canonicalDigest, asActor, createMemoryStore } from "./h3.mjs";
const st = createMemoryStore(); const s = setup(st);
const P = await intakeWith(st, "inspection-p", baseFiles());
const U = await intakeWith(st, "inspection-u", baseFiles(13).map(f => ({ ...f, path: "other-" + f.path, sha256: canonicalDigest("u" + f.path) })));
const set1 = F.decisionSet("core", { run: P, collection: s.other });
log("policy", await s.c(s.cur.publishPolicy, s.h.A, set1.policy, "policy"));
log("c1 (package P, 'An early experimental checkpoint.')", await s.c(s.cur.submit, s.other.submit, set1.candidate, "s1"));
const ctx = { collection: s.other, policy: set1.policy, candidate: set1.candidate };
log("A self-recuses on c1 (pending)", await s.c(s.cur.review, s.h.A, selfRecusal(ctx, 2, s.A), "recuse-a"));
// Unrelated candidate: different package U, different subject, different submitter.
const u1 = variant(s, U, 10, "Unrelated speech model from another lab.", { submittedBy: by(s.h.sc) });
log("u1 (package U, unrelated)", await s.c(s.cur.submit, s.h.sc, u1, "u1"));
const uctx = { ...ctx, candidate: u1 };
log("before bridge: A assesses u1", await s.c(s.cur.assess, s.h.A, assessBy(uctx, 11, s.A), "xa-u1"));
const decl = n => asActor(F.decisionSet("declined", { ...uctx, serial: n }).decision, s.h.B);
log("before bridge: B declines u1? (try defer first to keep it open) B defers u1",
  await s.c(s.ops.decide, s.h.B, asActor(F.decisionSet("deferred", { ...uctx, serial: 12 }).decision, s.h.B), "defer-u1"));
// Bridge: submitter-b submits one candidate whose subject equals u1's description and pins intake P.
const bridge = variant(s, P, 20, "Unrelated speech model from another lab.", { submittedBy: by(s.h.sb) });
if (process.env.BRIDGE !== "0") log("bridge candidate (u1's wording + intake P) by submitter-b, published by curator", await s.c(s.cur.submit, s.h.sb, bridge, "bridge"));
log("after bridge: A assesses u1", await s.c(s.cur.assess, s.h.A, assessBy(uctx, 21, s.A), "xa2-u1"));
const prior = await (async () => { const d = F.decisionSet("deferred", { ...uctx, serial: 12 }).decision; return asActor(d, s.h.B); })();
const reconsider = asActor(F.decisionSet("declined", { ...uctx, serial: 22, prior }).decision, s.h.B);
log("after bridge: B declines u1 (reconsidering B's deferral)", await s.c(s.ops.decide, s.h.B, reconsider, "decl-u1"));
// A later, fully unrelated candidate with the same generic wording also joins
const u2 = variant(s, U, 30, "Unrelated speech model from another lab.", { submittedBy: by(s.h.sc) });
log("u2 submitted", await s.c(s.cur.submit, s.h.sc, u2, "u2"));
const set3 = F.decisionSet("core", { run: U, collection: s.other, serial: 31, policy: set1.policy, candidate: u2 });
log("determine U", await s.c(s.ops.determine, s.other.determine, set3.determination, "det-u"));
log("after bridge: C admits u2 (package U) to core", await s.c(s.ops.decide, s.h.C, asActor(set3.decision, s.h.C), "core-u2"));
// held visibility
const u3 = variant(s, U, 40, "U again, held.", { submittedBy: by(s.h.sc) });
await s.ops.submit(s.h.sc.actor, s.h.sc.grant, { operationRef: "u3-held", record: u3 });
const l = await s.ops.listHeld(s.h.A.actor, s.h.A.grant, { collectionId: s.other.collectionId });
log("A sees held u3 (package U):", l.items.some(i => i.operationRef === "u3-held"));
