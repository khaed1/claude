// CC-4 replacement probe. Usage: node probe.mjs <ROOT built candidate> [memory|pglite] [negative-control]
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const ROOT=process.argv[2], pg=process.argv[3]==='pglite', NEG=process.argv[4]==='negative-control';
const load=p=>import(pathToFileURL(resolve(ROOT,p)));
const F=await load('test/support/admission/fixtures.mjs');
const P=await load('dist/persistence/index.js');
const {restoreArchive}=await load('dist/persistence/export.js');
console.log(process.version,pg?'pglite':'memory',NEG?'NEGATIVE-CONTROL':'');
const ap=a=>({admissionAssessmentId:a.admissionAssessmentId,admissionAssessmentRevisionId:a.revisionId});
const rp=r=>({reviewId:r.reviewId,reviewRevisionId:r.revisionId});
const get=(s,id)=>s.read(async r=>(await r.revision(id))?.record);
async function caseRun(name,fn){
 const cleanup=[],t={after:f=>cleanup.push(f)};
 const store=await (pg?F.openPgliteStore(t):F.openMemory(t));
 try{
  const {core,authorizer}=F.collections();
  const options={store,authorizer,clock:()=>F.AT};
  const api=F.curatorPublishes(P.createAdmissionOperations(options),options,core.decide);
  let n=0;
  async function write(method,record,expected,who=core.decide){
   const r=await api[method](who.actor,who.grant,{operationRef:name+'-'+(++n),record});
   const code=r.error?.code??r.status;
   assert.equal(code,expected,`${name} ${method}: expected ${expected} got ${code} ${JSON.stringify(r.error)}`);
   const stored=await get(store,record.revisionId);
   if(expected==='succeeded') assert.deepEqual(stored,record); else assert.equal(stored,undefined);
   return code;
  }
  const run=await F.publishIntake(store);
  const {policy:p,candidate:c,decision:d,determination:acc}=F.decisionSet('core',{run,collection:core});
  await write('publishPolicy',p,'succeeded');
  await write('submit',c,'succeeded',core.submit);
  await write('determine',acc,'succeeded',core.determine);
  const opts={candidate:c,collection:core,policy:p,run};
  async function admitted(dec){
   const id=dec.disposition.core.archiveRecord.archiveRecordId;
   const v=await api.getArchiveRecord(id);
   assert.equal(v.current,true); assert.equal(v.archiveClass,'core');
   assert.equal(v.currentDecision.decisionRevisionId,dec.revisionId);
   assert.equal(v.latestAccess.result,'allowed');
   const g={id:'export',actorId:'exporter',actions:['archive.export'],recordTypes:'*'};
   const svc=P.createArchiveService({...options,authorizer:P.createAuthorizer([g])});
   const e=await svc.exportArchive({id:g.actorId},g);
   assert.equal(e.status,'succeeded');
   const copy=F.openMemory(t); await restoreArchive(copy,e.archive);
   assert.deepEqual(await get(copy,dec.revisionId),await get(store,dec.revisionId));
   assert.deepEqual(await get(copy,v.revisionId),await get(store,v.revisionId));
   return `archive=current/core/allowed assessments=${dec.assessments.length} reviews=${dec.reviews.length} findings=${dec.findings.length} evidence=${dec.evidence.map(x=>x.kind).join(',')||'-'} rationale=${JSON.stringify(dec.rationale)} restore=equal`;
  }
  const out=await fn({write,opts,d,core,api,admitted,store});
  console.log('PASS',name,out);
 }finally{for(const f of cleanup.reverse()) await f();}
}
const OK='succeeded';
await caseRun('empty-basis',async({write,d})=>{
 await write('decide',{...d,evidence:[],assessments:[],reviews:[],findings:[]},'invalid-record');
 return 'decide=invalid-record (rules.ts:159 any-of check)';});
await caseRun('nonexistent-assessment',async({write,opts,d})=>{
 const a=F.assessment(opts); // never written
 await write('decide',{...d,evidence:[],assessments:[ap(a)]},'invalid-record');
 return 'decide=invalid-record';});
await caseRun('unauthorized-submitter',async({write,d,core})=>{
 await write('decide',d,'denied',core.submit); return 'decide=denied';});
await caseRun('bare-evidence-minimal-rationale',async({write,d,admitted,api})=>{
 const dec={...d,assessments:[],reviews:[],findings:[],rationale:'Proceed.',evidence:[{kind:'evidence',evidenceId:F.id('evidence',9876)}]};
 const expected=NEG?'denied':OK; // negative control: falsely asserts the write is refused
 await write('decide',dec,expected);
 const s=await api.search({recordType:'admission-assessment',limit:20});
 assert.equal(s.items.length,0);
 return 'decide=succeeded public-assessments=0 '+await admitted(dec);});
await caseRun('valid-direct',async({write,opts,d,admitted})=>{
 const a=F.assessment(opts); await write('assess',a,OK);
 const dec={...d,evidence:[],assessments:[ap(a)]};
 await write('decide',dec,OK); return await admitted(dec);});
await caseRun('valid-indirect-review',async({write,opts,d,admitted})=>{
 const a=F.assessment(opts); await write('assess',a,OK);
 const r=F.review({...opts,assessment:a}); await write('review',r,OK);
 assert.ok(JSON.stringify(r).includes(a.revisionId),'review cites assessment');
 const dec={...d,evidence:[],assessments:[],reviews:[rp(r)]};
 await write('decide',dec,OK); return 'review->assessment '+await admitted(dec);});
await caseRun('external-assessment-as-record-ref',async({write,d,admitted})=>{
 const dec={...d,assessments:[],reviews:[],findings:[],rationale:'Admitted on the external evaluation EXT-1 recorded as evidence.',evidence:[{kind:'evidence',evidenceId:F.id('evidence',1111)}]};
 await write('decide',dec,OK); return 'indistinguishable from bare case: '+await admitted(dec);});
console.log('DONE all assertions held');
