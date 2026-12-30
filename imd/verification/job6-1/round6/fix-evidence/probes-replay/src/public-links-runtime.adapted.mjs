import assert from 'node:assert/strict';
import * as F from './test/support/admission/fixtures.mjs';
import { createAdmissionOperations } from './dist/persistence/admission-operations.js';
import { createAuthorizer } from './dist/persistence/authz.js';
import { createArchiveService } from './dist/persistence/export.js';
const backend = process.argv[2] ?? 'memory';
assert.ok(['memory','pglite'].includes(backend));
const open = backend === 'memory' ? F.openMemory : F.openPgliteStore;
const close = [], t = {after: fn => close.push(fn)};
const code = r => r.error?.code ?? r.status;
const ok = r => { assert.equal(r.status,'succeeded',JSON.stringify(r.error)); return r; };
try {
  const store = await open(t), cfg = F.collections(), c = cfg.other;
  const peer = {actor:{id:'public-peer'},grant:{id:'public-peer-submit',actorId:'public-peer',
    actions:['admission.submit'],recordTypes:'*',collectionId:c.collectionId}};
  const authorizer = createAuthorizer([...cfg.grants,peer.grant],cfg.admission);
  const opts = {store,authorizer,clock:()=>F.AT};
  const api = F.curatorPublishes(createAdmissionOperations(opts),opts,c.decide);
  let serial = 0;
  async function call(method,h,record,want='succeeded',operationRef='public-links-'+ ++serial) {
    const before = await store.read(r=>r.counts());
    const result = await api[method](h.actor,h.grant,{operationRef,record});
    assert.equal(code(result),want,method+' '+JSON.stringify(result));
    const after = await store.read(r=>r.counts());
    if(want!=='succeeded') assert.deepEqual(after,before,'public ledger changed on refusal');
    console.log(`${backend} ${method} ${operationRef}: ${want}; public=${after.revisions-before.revisions}/${after.operations-before.operations}/${after.events-before.events}`);
    return result;
  }
  const p = F.policy({collection:c});
  await call('publishPolicy',c.decide,p);
  const first = F.candidate({collection:c,serial:1,withoutIntake:true});
  await call('submit',c.submit,first);
  const next = {...first,revisionId:F.rev(9001),previousRevisionId:first.revisionId,
    revisionReason:'Additional public release context.',openQuestions:['Date remains uncertain.']};
  const foreign = {...next,submittedBy:{...next.submittedBy,actorId:peer.actor.id,capabilityId:peer.grant.id}};
  await call('submit',peer,foreign,'denied');
  await call('submit',c.submit,next);
  const aopts = {collection:c,serial:2,policy:p,candidate:next};
  const a = F.assessment(aopts);
  const missingRevision = F.rev(999999), missingFinding = F.id('finding',999999);
  await call('assess',c.decide,{...a,rationale:'Context '+missingRevision},'invalid-record');
  await call('assess',c.decide,a,'invalid-record',missingRevision);
  await call('assess',c.decide,{...a,rationale:'Context '+missingFinding.toUpperCase()},'invalid-record');
  await call('assess',c.decide,a,'invalid-record',missingFinding);
  await call('assess',c.decide,{...a,rationale:'Previous public revision '+first.revisionId});
  // (adapted, RMA) the Registry decision cites the assessment made above as its basis.
  const d = {...F.decisionSet('registry',{...aopts,serial:3}).decision,
    assessments:[{admissionAssessmentId:a.admissionAssessmentId,admissionAssessmentRevisionId:a.revisionId}]};
  await call('decide',c.decide,d);
  const run = await F.publishIntake(store,{operationRef:'public-observation',public:true});
  const otherRun = await F.publishIntake(store,{operationRef:'other-observation',public:true});
  const intakeCandidate = F.candidate({collection:c,serial:4,run});
  await call('submit',c.submit,intakeCandidate);
  const set = F.decisionSet('registry',{collection:c,serial:5,run,policy:p,candidate:intakeCandidate});
  await call('decide',c.decide,{...set.decision,findings:[]},'invalid-record');
  const f = otherRun.findings.public[0];
  await call('decide',c.decide,{...set.decision,findings:[{findingId:f.findingId,
    findingRevisionId:f.revisionId,concern:'security',treatment:'Considered.'}]},'invalid-record');
  await call('decide',c.decide,set.decision);
  const actor = {id:'public-backup'};
  const grant = {id:'public-backup',actorId:actor.id,recordTypes:'*',actions:['archive.export','archive.import']};
  const archives = s=>createArchiveService({store:s,authorizer:createAuthorizer([grant]),clock:()=>F.AT});
  const original = ok(await archives(store).exportArchive(actor,grant)).archive;
  const dest = await open(t);
  ok(await archives(dest).importArchive(actor,grant,original));
  assert.deepEqual(ok(await archives(dest).exportArchive(actor,grant)).archive,original);
  assert.deepEqual(await dest.read(r=>r.counts()),await store.read(r=>r.counts()));
  for(const record of [first,next,d,intakeCandidate,set.decision,f]) {
    const [before,after] = await Promise.all([store.read(r=>r.revision(record.revisionId)),dest.read(r=>r.revision(record.revisionId))]);
    assert.deepEqual(after,before);
  }
  console.log(`${backend} normal revision + non-Core public evidence: import succeeded; re-export identical; counts=${JSON.stringify(await dest.read(r=>r.counts()))}`);
} finally { for(const fn of close.reverse()) await fn(); }
