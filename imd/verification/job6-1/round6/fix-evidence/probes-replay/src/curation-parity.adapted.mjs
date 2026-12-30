// Run from the pinned candidate checkout: node --input-type=module < curation-parity.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AT, collections, curatorPublishes, decisionSet, determination, assessment,
  review, reassessment, openMemory, openPgliteStore, publishIntake }
  from "./test/support/admission/fixtures.mjs";
import { createAdmissionOperations } from "./dist/persistence/admission-operations.js";
import { createAuthorizer } from "./dist/persistence/authz.js";
import { createArchiveService } from "./dist/persistence/export.js";

const F = {CU:"src/persistence/admission-curation.ts", OP:"src/persistence/admission-operations.ts",
  AR:"src/persistence/admission-archive.ts", ST:"src/persistence/admission-store.ts",
  RU:"src/contracts/canonical/admission/rules.ts", EX:"src/persistence/export.ts",
  RF:"src/persistence/references.ts", GA:"src/admission/gates.ts"};
const lines = Object.fromEntries(Object.entries(F).map(([k,p])=>[k,readFileSync(p,"utf8").split("\n")]));
const REPLAY = ["AR","ST","RU","EX","RF","GA"];   // everything admissionHistory/import reaches
function sites(keys, re) { const out=[]; for (const k of keys) lines[k].forEach((l,i)=>{ if (re.test(l)) out.push(`${k}:${i+1}`); }); return out; }
// (adapted for r6-replay) The live checks now call shared rule functions; each
// row names the call site on the live path and the same call on the replay path.
const rules = [
  ["R1 assessment criteria must be criterion-kind clauses (adviceFitsPolicy)", ["CU"], /adviceFitsPolicy\(record, policy\)/, /adviceFitsPolicy\(record, policyOf\(record\)\)/],
  ["R2 considered classes subset of policy.archiveClasses (adviceFitsPolicy)", ["CU"], /adviceFitsPolicy\(record, policy\)/, /adviceFitsPolicy\(record, policyOf\(record\)\)/],
  ["R3 review's cited assessment policy current at review time", ["CU"], /requirePolicy\(collectionId, assessment\.policy\)/, /cited\.policy\.policyRevisionId === record\.policy\.policyRevisionId/],
  ["R4 decision's cited review has same policy id/revision/version (citedReviewMatches)", ["OP"], /citedReviewMatches\(decision, pin/, /citedReviewMatches\(record, pin/],
  ["R5 D-08 allowed statement not bare URL / bare 'public' (allowanceStated)", ["CU"], /allowanceStated\(record\)/, /allowanceStated\(record\)/],
  ["R6 access-change trigger governs now (stale otherwise)", ["CU"], /current\(state\.governs\(access\)\)/, /governance\.governs\(/],
  ["R7 access-change within prior Core scope and not the decision's own allowance", ["CU"], /governsWithin\(access/, /governance\.governsWithin\(/],
  ["R8 non-Core prior: access pin is latest on its scope", ["CU"], /checkPreviousDetermination\(collectionId, access\.scope/, /latest\.revisionId === record\.access\.determinationRevisionId/],
  ["C1 (control) eligibility support CC-3 shared", ["CU"], /eligibilitySupported\(record\)/, /eligibilitySupported\(record\)/],
  ["C2 (control) clause keys exist in policy (shared delegate)", ["CU"], /eligibilitySupported/, /clauseKeys\.every|listed\(policy, clauseKey/],
  ["C3 (control) decision considered subset of policy classes", ["OP","GA"], /considered/, /d\.considered\.every/],
];
let missing=0;
for (const [name, liveKeys, liveRe, replayRe] of rules) {
  const live = sites(liveKeys, liveRe), rep = sites(REPLAY, replayRe);
  const gap = live.length>0 && rep.length===0; if (gap) missing++;
  console.log(`${name}\n   live: ${live.join(", ")||"-"}\n   replay: ${rep.join(", ")||"NONE"}  => ${gap?"LIVE-ONLY":"present in both"}`);
}
console.log(`live-only rules: ${missing}`);
for (const [label,open] of [["memory",openMemory],["PGlite",openPgliteStore]]) {
  const clean = [], t = {after:f=>clean.push(f)};
  try {
    const store = await open(t), {core,authorizer} = collections();
    const opts = {store,authorizer,clock:()=>AT};
    const api = curatorPublishes(createAdmissionOperations(opts),opts,core.decide);
    let i = 0;
    async function call(method,h,record,want="succeeded") {
      const r = await api[method](h.actor,h.grant,{operationRef:"cur-"+ ++i,record});
      assert.equal(r.error?.code ?? r.status,want,method+" "+JSON.stringify(r.error)); return want;
    }
    const run = await publishIntake(store), s = decisionSet("core",{run});
    const o = {run,policy:s.policy,candidate:s.candidate};
    await call("publishPolicy",core.decide,s.policy);
    await call("submit",core.submit,s.candidate);
    const a = assessment(o), r = review({...o,assessment:a},{reviewers:[{actorId:"panel"}]});
    await call("assess",core.decide,a); await call("review",core.decide,r);
    await call("determine",core.determine,s.determination);
    const d = {...s.decision,evidence:[],reviews:[{reviewId:r.reviewId,reviewRevisionId:r.revisionId}]};
    await call("decide",core.decide,d);
    const p = run.parts.at(-1);
    const scope = {kind:"entries",description:"One file.",manifests:[{manifestId:p.manifestId,
      manifestRevisionId:p.revisionId,entryKeys:[p.components.at(-1).entryKey]}]};
    const x = determination({...o,serial:31,result:"restricted",scope});
    await call("determine",core.determine,x);
    const req = (serial,v)=>reassessment({...o,serial,decision:d},{trigger:"access-change",
      access:{determinationId:v.determinationId,determinationRevisionId:v.revisionId}});
    const r1 = await call("reassess",core.submit,req(32,x));
    const r2 = await call("reassess",core.submit,req(33,s.determination),"invalid-record");
    await call("determine",core.determine,determination({...o,serial:34,result:"allowed",previous:x}));
    const r3 = await call("reassess",core.submit,req(35,x),"stale-revision");
    const actor = {id:"backup"}, grant = action=>({id:action,actorId:actor.id,recordTypes:"*",actions:[action]});
    const out = grant("archive.export"), into = grant("archive.import");
    const service = st=>createArchiveService({store:st,authorizer:createAuthorizer([out,into]),clock:()=>AT});
    const ok = x=>{ assert.equal(x.status,"succeeded",JSON.stringify(x.error)); return x.archive; };
    const archive = ok(await service(store).exportArchive(actor,out));
    const dest = service(await open(t));
    ok(await dest.importArchive(actor,into,archive));
    assert.deepEqual(ok(await dest.exportArchive(actor,out)),archive);
    console.log(`${label}: policy,candidate,assess,review,allow,decide(review-cited),restrict-1-file OK; reassess(restriction)=${r1}; reassess(own allowance)=${r2}; lift; reassess(lifted)=${r3}; export->import->re-export identical `);
  } finally { for (const c of clean.reverse()) await c(); }
}
