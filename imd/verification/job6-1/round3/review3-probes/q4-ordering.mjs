// Recusal ordering: candidates submitted before the recusal, recusal on the later candidate.
import { F, setup, intakeWith, baseFiles, by, selfRecusal, assessBy, variant, log, asActor, createMemoryStore } from "./h3.mjs";
const st = createMemoryStore(); const s = setup(st);
const P = await intakeWith(st, "inspection-p", baseFiles());
const Q = await intakeWith(st, "inspection-q", baseFiles()); // identical package, second intake
const set1 = F.decisionSet("core", { run: P, collection: s.other });
log("policy", await s.c(s.cur.publishPolicy, s.h.A, set1.policy, "policy"));
log("c1 (P) by submitter", await s.c(s.cur.submit, s.other.submit, set1.candidate, "s1"));
const cA = variant(s, Q, 5, "A's own wording.", { submittedBy: by(s.h.ASubmit) });
log("cA (Q, identical) by A BEFORE recusal", await s.c(s.cur.submit, s.h.ASubmit, cA, "sA"));
const c3 = variant(s, Q, 6, "Third wording.", { submittedBy: by(s.h.sb) });
log("c3 (Q) by submitter-b BEFORE recusal", await s.c(s.cur.submit, s.h.sb, c3, "s3"));
// A recuses on c3 (the later candidate), not c1
const ctx3 = { collection: s.other, policy: set1.policy, candidate: c3 };
log("A self-recuses on c3", await s.c(s.cur.review, s.h.A, selfRecusal(ctx3, 7, s.A), "recuse"));
const ctx1 = { ...ctx3, candidate: set1.candidate };
log("A assesses c1 (earlier, other intake, same package)", await s.c(s.cur.assess, s.h.A, assessBy(ctx1, 8, s.A), "x1"));
const revA = { ...cA, revisionId: F.id("revision", 990005), previousRevisionId: cA.revisionId, revisionReason: "More detail." };
log("A revises own cA", await s.c(s.cur.submit, s.h.ASubmit, revA, "sA2"));
const setA = F.decisionSet("core", { run: Q, collection: s.other, serial: 9, policy: set1.policy, candidate: cA });
log("determine Q", await s.c(s.ops.determine, s.other.determine, setA.determination, "det"));
log("A admits own cA", await s.c(s.ops.decide, s.h.A, setA.decision, "dA"));
const wd = { ...F.decisionSet("withdrawn", { collection: s.other, serial: 10, policy: set1.policy, candidate: cA }).decision };
wd.authority = { ...wd.authority, actorId: s.A, capabilityId: s.h.ASubmit.grant.id };
log("A (as submitter) withdraws own cA", await s.c(s.ops.withdraw, s.h.ASubmit, wd, "wA"));
