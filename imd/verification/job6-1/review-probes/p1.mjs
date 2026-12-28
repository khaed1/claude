import { F, createAdmissionOperations, createAuthorizer, createMemoryStore, call, log } from "./h.mjs";
function curators(store, ...names) {
  const cfg = F.collections(); const { other, admission, grants } = cfg; const handles = {};
  for (const actorId of names) {
    const grant = { ...other.decide.grant, actorId, id: actorId + "-grant" }; grants.push(grant);
    admission.collections[0].curators.push(actorId); handles[actorId] = { actor: { id: actorId }, grant };
  }
  const submit2 = { ...other.submit.grant, actorId: "submitter-b", id: "submit-b" }; grants.push(submit2);
  handles.submitB = { actor: { id: "submitter-b" }, grant: submit2 };
  return { other, handles, ops: createAdmissionOperations({ store, authorizer: createAuthorizer(grants, admission), clock: () => F.AT }) };
}
const asActor = (r, { actor, grant }) => ({ ...r, authority: { ...r.authority, actorId: actor.id, capabilityId: grant.id } });
const rpin = r => ({ reviewId: r.reviewId, reviewRevisionId: r.revisionId });
function recusing(ctx, serial, by, recused, replacement) {
  return F.review({ ...ctx, serial }, { assessments: [], reviewers: [{ actorId: by }], recordedBy: { actorId: by, basis: "Charter." },
    recusals: [{ actorId: recused, conflict: "Contributor.", scope: "The release.", replacement }] });
}
for (const label of ["memory"]) {
  // Case A: report reproduction
  { const store = createMemoryStore(); const s = curators(store, "B", "C");
    const ctx = { collection: s.other, policy: F.policy({ collection: s.other }), candidate: F.candidate({ collection: s.other, withoutIntake: true }) };
    log("policy", await call(s.ops.publishPolicy, s.other.decide, ctx.policy, "policy"));
    log("submit", await call(s.ops.submit, s.other.submit, ctx.candidate, "submit"));
    const asg = recusing(ctx, 2, "B", s.other.curator, { kind: "designated", actorId: "B", process: "Charter." });
    log("B recuses A, designates B (no evidence of authority):", await call(s.ops.review, s.handles.B, asg, "asg"));
    const { decision } = F.decisionSet("declined", ctx);
    log("A declines reviews:[]:", await call(s.ops.decide, s.other.decide, { ...decision, reviews: [] }, "d-a"));
    log("A declines citing:", await call(s.ops.decide, s.other.decide, { ...decision, reviews: [rpin(asg)] }, "d-a2"));
    log("C declines:", await call(s.ops.decide, s.handles.C, asActor(decision, s.handles.C), "d-c"));
    // Variant: candidate revised by submitter -> new candidate revision; does recusal still bind A?
    const rev2 = F.candidate({ collection: s.other, withoutIntake: true }, { revisionId: F.rev(999001), previousRevisionId: ctx.candidate.revisionId, revisionReason: "Fix." });
    log("submitter revises candidate:", await call(s.ops.submit, s.other.submit, rev2, "submit-rev2"));
    const d2 = F.decisionSet("declined", { ...ctx, candidate: rev2, serial: 5 }).decision;
    log("A declines candidate rev2:", await call(s.ops.decide, s.other.decide, d2, "d-a-rev2"));
    // Variant: a second candidate (different candidateId) for the same subject by another submitter.
    const cand2 = F.candidate({ collection: s.other, withoutIntake: true, serial: 7 }, { submittedBy: { ...ctx.candidate.submittedBy, actorId: "submitter-b", capabilityId: "submit-b" } });
    log("second candidate same subject:", await call(s.ops.submit, s.handles.submitB, cand2, "submit-c2"));
    const d3 = F.decisionSet("declined", { ...ctx, candidate: cand2, serial: 7 }).decision;
    log("A declines second candidate (recusal not carried):", await call(s.ops.decide, s.other.decide, d3, "d-a-c2"));
    // Variant: a recused A records a review that recuses B and designates A? (A may not designate self as replacement for B? allowed)
    const counter = recusing(ctx, 8, s.other.curator, "B", { kind: "designated", actorId: s.other.curator, process: "Charter." });
    const ctx2 = { ...ctx, candidate: rev2 };
    const counter2 = recusing(ctx2, 8, s.other.curator, "B", { kind: "designated", actorId: s.other.curator, process: "Charter." });
    log("recused A records review recusing B, designating A:", await call(s.ops.review, s.other.decide, counter2, "counter"));
    log("B decides after counter-recusal:", await call(s.ops.decide, s.handles.B, asActor(d2, s.handles.B), "d-b-after"));
    log("A decides after counter-recusal:", await call(s.ops.decide, s.other.decide, { ...d2, decisionId: F.id("admission-decision", 77), revisionId: F.rev(77) }, "d-a-after"));
    log("C decides after counter:", await call(s.ops.decide, s.handles.C, asActor({ ...d2, decisionId: F.id("admission-decision", 78), revisionId: F.rev(78) }, s.handles.C), "d-c-after"));
    await store.close();
  }
}
