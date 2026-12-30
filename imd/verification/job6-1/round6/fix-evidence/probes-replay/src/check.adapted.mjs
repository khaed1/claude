import assert from "node:assert/strict";
import {createAdmissionOperations, createAuthorizer, createOperations, discover}
  from "./dist/persistence/index.js";
import {validateAdmissionRecord} from "./dist/contracts/canonical/admission.js";
import * as F from "./test/support/admission/fixtures.mjs";

const clock = () => F.AT;
for (const backend of ["openMemory", "openPgliteStore"]) {
  const clean = [];
  const store = await F[backend]({after: fn => clean.push(fn)});
  try {
    console.log(backend);
    const {core: c, authorizer} = F.collections();
    const opts = {store, authorizer, clock};
    const api = F.curatorPublishes(createAdmissionOperations(opts), opts, c.decide);
    let seq = 0;
    async function put(method, {actor, grant}, record) {
      const r = await api[method](actor, grant, {operationRef:"model-"+ ++seq, record});
      assert.equal(r.status, "succeeded", JSON.stringify(r.error));
    }
    const query = q => store.read(reader => discover(reader, q));
    const read = async id => (await query({kind:"revision", id})).items[0].record;
    async function count(recordType) {
      const p = await api.search({recordType, asOf:F.AT});
      assert.equal(p.nextCursor, null);
      return p.items.length;
    }
    const policy = F.policy({collection:c});
    await put("publishPolicy", c.decide, policy);
    const a = {collection:c, policy, serial:1, withoutIntake:true};
    const candidate = F.candidate(a);
    await put("submit", c.submit, candidate);
    const fit = F.assessment({...a, candidate}, {
      considered:["historical-registry"], scope:"Early checkpoint history.",
      evaluation:{kind:"portfolio", contribution:"Fills a gap in early methods.",
        redundancy:"No equivalent account.", sustainability:"Metadata only."},
      rationale:"A short record preserves context at low cost.",
      uncertainty:["Dating approximate."]});
    await put("assess", c.decide, fit);
    assert.deepEqual(await read(fit.revisionId), fit);
    const scored = validateAdmissionRecord({...fit, evaluation:{...fit.evaluation, score:1}});
    console.log("portfolio", await count("admission-assessment"),
      "decisions", await count("admission-decision"), "scoreValid", scored.valid);

    const sample = F.registryRecord(a);
    const states = ["not-retained","unavailable","not-acquired","restricted","outside-scope"];
    const valid = files => validateAdmissionRecord({...sample, files}).valid;
    console.log("fileStates", states.filter(state=>valid({...sample.files, state})).length,
      "retainedTrue", valid({...sample.files, retained:true}));
    const event = {kind:"record", recordType:"transformation",
      recordId:F.id("transformation", 1), revisionId:F.rev(900)};
    console.log("transformationShape", validateAdmissionRecord({...fit, evidence:[event]}).valid);

    const modelId = F.id("model", 1);
    const versions = [1,2].map(n => F.id("model-version", n));
    const grant = {id:"catalog", actorId:"catalog", recordTypes:"*", actions:["records.create"]};
    const writer = createOperations({store, clock, authorizer:createAuthorizer([grant])});
    const result = await writer.write({id:grant.actorId}, grant, {
      type:"records.create", operationRef:"catalog",
      expectedHeads:Object.fromEntries([modelId,...versions].map(k=>[k,null])),
      records:[{schemaVersion:"1", recordType:"model", modelId, revisionId:F.rev(501), name:"Study"},
        ...versions.map((modelVersionId,i)=>({schemaVersion:"1", recordType:"model-version",
          modelVersionId, modelId, revisionId:F.rev(511+i)}))]});
    assert.equal(result.status, "succeeded", JSON.stringify(result.error));
    const archives = [];
    for (const [i, modelVersionId] of [...versions, versions[1]].entries()) {
      const core = i === 2;
      const run = core ? await F.publishIntake(store) : undefined;
      const o = {collection:c, policy, serial:2+i, run, withoutIntake:!core};
      const candidate = F.candidate(o, {subject:{kind:"resolved", modelId, modelVersionId}});
      const s = F.decisionSet(core ? "core":"registry", {...o, candidate});
      await put("submit", c.submit, candidate);
      // (adapted, RMA) every Registry decision now cites an assessment; the probe gave one to the second only.
      if (!core) {
        const advice = F.assessment({...o, candidate}, {
          considered:["historical-registry"], evaluation:fit.evaluation, rationale:fit.rationale});
        await put("assess", c.decide, advice);
        s.decision.assessments = [{admissionAssessmentId:advice.admissionAssessmentId,
          admissionAssessmentRevisionId:advice.revisionId}];
      }
      if (core) {
        await put("determine", c.determine, s.determination);
        const access = await read(s.determination.revisionId);
        console.log(access.action, access.result, access.notDetermined.join(","));
      }
      await put("decide", c.decide, s.decision);
      const d = await read(s.decision.revisionId);
      assert.deepEqual(d, s.decision);
      const r = await read(s.archives[0].revisionId);
      assert.deepEqual(r, s.archives[0]);
      archives.push(r);
      if (!core) console.log("registry", i+1, d.evidence[0].kind, d.assessments.length,
        d.reviews.length, d.findings.length, "coreRecords", await count("core-archive-record"));
    }
    for (const r of archives) {
      const v = await api.getArchiveRecord(r.archiveRecordId, {asOf:F.AT});
      assert.equal(v.links.nextCursor, null);
      assert.deepEqual(v.scope, r.scope);
      assert.deepEqual(v.files, r.files ?? null);
      assert.deepEqual(v.coverage, r.coverage ?? null);
      assert.deepEqual(v.publicDownload, r.publicDownload ?? null);
      assert.equal(v.decision.decisionRevisionId, r.decision.decisionRevisionId);
      assert.equal(v.current, true);
      assert.equal(v.currentArchiveRecords.length, 1);
      assert.deepEqual(v.doesNotImply, r.doesNotImply);
      const peers = v.links.items.filter(x=>archives.some(y=>y.revisionId===x.revisionId));
      console.log(v.archiveClass, v.current, v.files?.state ?? v.publicDownload.trigger,
        "out", r.links.length, "inFromArchives", peers.length);
    }
    for (const id of [modelId, versions[1]]) {
      const m = await query({kind:"inbound", targetKind:"subject", id});
      assert.equal(m.nextCursor, null);
      console.log(id===modelId ? "model" : "version2", "linked archives", archives.filter(r=>
        m.items.some(x=>x.revisionId===r.revisionId && x.field.startsWith("/subject/"))).length);
    }
  } finally { for (const fn of clean) await fn(); }
}
