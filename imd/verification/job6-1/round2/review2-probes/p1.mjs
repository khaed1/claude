// F1/F7/F8 re-run: recusal binding, mutual recusal, self-designation, review/assessment by recused curator.
import { F, createAdmissionOperations, createAuthorizer, createMemoryStore, fmt, log } from "./h.mjs";
function curators(store, ...names) {
  const cfg = F.collections(); const { other, admission, grants } = cfg; const handles = {};
  for (const actorId of names) {
    const grant = { ...other.decide.grant, actorId, id: actorId + "-grant" }; grants.push(grant);
    admission.collections[0].curators.push(actorId); handles[actorId] = { actor: { id: actorId }, grant };
  }
  const submit2 = { ...other.submit.grant, actorId: "submitter-b", id: "submit-b" }; grants.push(submit2);
  handles.submitB = { actor: { id: "submitter-b" }, grant: submit2 };
  const ops = createAdmissionOperations({ store, authorizer: createAuthorizer(grants, admission), clock: () => F.AT });
  const c = async (method, handle, record, ref, publisher = handles.C) => {
    const r = await method(handle.actor, handle.grant, { operationRef: ref, record });
    if (r.status !== "received") return fmt(r);
    const p = await ops.publishHeld(publisher.actor, publisher.grant, { operationRef: ref, collectionId: record.collectionId });
    return "received->" + fmt(p);
  };
  return { other, handles, ops, c };
}
const asActor = (r, { actor, grant }) => ({ ...r, authority: { ...r.authority, actorId: actor.id, capabilityId: grant.id } });
const rpin = r => ({ reviewId: r.reviewId, reviewRevisionId: r.revisionId });
function recusing(ctx, serial, by, recused, replacement, extra = {}) {
  return F.review({ ...ctx, serial }, { assessments: [], reviewers: [{ actorId: by === recused ? "panel" : by }], recordedBy: { actorId: by, basis: "Charter." },
    recusals: [{ actorId: recused, conflict: "Contributor.", scope: "The release.", replacement }], ...extra });
}
const store = createMemoryStore(); const s = curators(store, "B", "C", "D");
const A = s.other.decide; const H = s.handles;
const ctx = { collection: s.other, policy: F.policy({ collection: s.other }), candidate: F.candidate({ collection: s.other, withoutIntake: true }) };
log("policy", fmt(await s.ops.publishPolicy(A.actor, A.grant, { operationRef: "policy", record: ctx.policy })));
log("submit", await s.c(s.ops.submit, s.other.submit, ctx.candidate, "submit"));
// F8: B recuses A and designates B
log("F8 B recuses A, designates B:", await s.c(s.ops.review, H.B, recusing(ctx, 2, "B", s.other.curator, { kind: "designated", actorId: "B", process: "Charter." }), "asg"));
log("F8 B recuses A, designates C:", await s.c(s.ops.review, H.B, recusing(ctx, 3, "B", s.other.curator, { kind: "designated", actorId: "C", process: "Charter." }), "asg2"));
// A self-recuses with pending
const selfA = recusing(ctx, 4, s.other.curator, s.other.curator, { kind: "pending" });
log("A self-recuses (pending):", await s.c(s.ops.review, A, selfA, "selfA"));
log("A self-recuses designating B (should deny):", await s.c(s.ops.review, A, recusing(ctx, 5, s.other.curator, s.other.curator, { kind: "designated", actorId: "B", process: "x" }), "selfA2"));
const { decision } = F.decisionSet("declined", ctx);
log("F1 A declines (recused):", fmt(await s.ops.decide(A.actor, A.grant, { operationRef: "d-a", record: decision })));
log("F1 C declines with A pending:", fmt(await s.ops.decide(H.C.actor, H.C.grant, { operationRef: "d-c", record: asActor(decision, H.C) })));
const defer = asActor(F.decisionSet("deferred", ctx).decision, H.C);
log("F1 C defers with A pending:", fmt(await s.ops.decide(H.C.actor, H.C.grant, { operationRef: "d-c-def", record: defer })));
const after = F.decisionSet("declined", { ...ctx, serial: 20, prior: defer }).decision;
// F1: recused A records review / recusal / assessment
log("F1 recused A records review recusing B:", await s.c(s.ops.review, A, recusing(ctx, 6, s.other.curator, "B", { kind: "pending" }), "counter"));
log("F1 recused A records plain review:", await s.c(s.ops.review, A, F.review({ ...ctx, serial: 7 }, { assessments: [], reviewers: [{ actorId: s.other.curator }], recordedBy: { actorId: s.other.curator, basis: "x" } }), "rv7"));
log("F1 C review naming A as reviewer:", await s.c(s.ops.review, H.C, F.review({ ...ctx, serial: 8 }, { assessments: [], reviewers: [{ actorId: s.other.curator }], recordedBy: { actorId: "C", basis: "x" } }), "rv8"));
log("F1 recused A assesses:", await s.c(s.ops.assess, A, F.assessment({ ...ctx, serial: 9 }), "as9"));
// mutual: B self-recuses pending too
log("B self-recuses pending:", await s.c(s.ops.review, H.B, recusing(ctx, 10, "B", "B", { kind: "pending" }), "selfB"));
// C designates D for A; D designates C for B -> latest replacement per actor
log("C designates D for A:", await s.c(s.ops.review, H.C, recusing(ctx, 11, "C", s.other.curator, { kind: "designated", actorId: "D", process: "Charter." }), "cDa"));
log("C decides (D is designated for A; B pending):", fmt(await s.ops.decide(H.C.actor, H.C.grant, { operationRef: "d-c2", record: asActor(decision, H.C) })));
log("D decides (B still pending):", fmt(await s.ops.decide(H.D.actor, H.D.grant, { operationRef: "d-d", record: asActor(decision, H.D) })));
log("D designates D for B (self, deny):", await s.c(s.ops.review, H.D, recusing(ctx, 12, "D", "B", { kind: "designated", actorId: "D", process: "x" }), "dDb"));
log("C designates D for B:", await s.c(s.ops.review, H.C, recusing(ctx, 13, "C", "B", { kind: "designated", actorId: "D", process: "Charter." }), "cDb"));
log("C decides now (D designated for both):", fmt(await s.ops.decide(H.C.actor, H.C.grant, { operationRef: "d-c3", record: asActor(after, H.C) })));
log("D decides now:", fmt(await s.ops.decide(H.D.actor, H.D.grant, { operationRef: "d-d2", record: asActor(after, H.D) })));
// F7: a second candidate same subject (resolved), different submitter
const cand2 = F.candidate({ collection: s.other, withoutIntake: true, serial: 70 }, { submittedBy: { ...ctx.candidate.submittedBy, actorId: "submitter-b", capabilityId: "submit-b" } });
log("F7 2nd candidate same subject:", await s.c(s.ops.submit, H.submitB, cand2, "submit-c2"));
const d3 = F.decisionSet("declined", { ...ctx, candidate: cand2, serial: 70 }).decision;
log("F7 A declines 2nd candidate:", fmt(await s.ops.decide(A.actor, A.grant, { operationRef: "d-a-c2", record: d3 })));
log("F7 C declines 2nd candidate (D designated):", fmt(await s.ops.decide(H.C.actor, H.C.grant, { operationRef: "d-c-c2", record: asActor(d3, H.C) })));
// F7 bypass: an unresolved-subject candidate for the same model, created by curator A itself
log("subject of cand1:", JSON.stringify(ctx.candidate.subject));
const cand3 = F.candidate({ collection: s.other, withoutIntake: true, serial: 80 }, { subject: { kind: "unresolved", description: "An early experimental checkpoint (loosely)." } });
log("cand3 valid?", "ok");
log("F7b submitter-b submits unresolved-subject candidate:", await s.c(s.ops.submit, H.submitB, { ...cand3, submittedBy: { ...cand3.submittedBy, actorId: "submitter-b", capabilityId: "submit-b" } }, "submit-c3"));
const d4 = F.decisionSet("declined", { ...ctx, candidate: { ...cand3, submittedBy: { ...cand3.submittedBy, actorId: "submitter-b", capabilityId: "submit-b" } }, serial: 80 }).decision;
log("F7b recused A declines unresolved candidate:", fmt(await s.ops.decide(A.actor, A.grant, { operationRef: "d-a-c3", record: d4 })));
await store.close();
