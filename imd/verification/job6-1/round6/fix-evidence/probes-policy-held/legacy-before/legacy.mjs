import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {createMemoryStore} from './v5/dist/persistence/memory-store.js';
const forms={
 clean:'2027-01-01T00:00:00Z', leap:'2026-12-31T23:59:60Z',
 space:'2027-01-01 00:00:00Z', hour:'2027-01-01T05:00:00+05',
 compact:'2027-01-01T05:00:00+0500'
};
const [key,path,mode]=process.argv.slice(2);
assert(Object.hasOwn(forms,key));
const active='2026-03-02T00:00:00.000Z';
let now='2026-03-01T10:00:00.000Z';
const clock=()=>now;
const code=r=>r.error?.code??r.status;
const count=s=>s.read(async r=>{
 const {revisions,subjects,operations,events}=await r.counts();
 return [revisions,subjects,operations,events].join('/');
});
const groups=[1,2,3].map(number=>{
 const collectionId='urn:tessera:collection:00000000-0000-4000-8000-'+String(number).padStart(12,'0');
 const curator=number===1?'steward':'curator-'+number;
 function handle(action,actorId){
  return {actor:{id:actorId},grant:{id:'grant-'+number+'-'+action,actorId,
   collectionId,actions:[action],recordTypes:'*'}};
 }
 return {number,collectionId,curator,decide:handle('admission.decide',curator),
  submit:handle('admission.submit','submitter-'+number)};
});
const [C,A,T]=groups;
async function open(v){
 const load=p=>import('./v'+v+'/'+p+'.js');
 const F=await import('./v'+v+'/test/support/admission/fixtures.mjs');
 const {openPglite}=await import('./v'+v+'/test/support/persistence/pglite.mjs');
 const {openPostgresStore}=await load('dist/persistence/postgres/index');
 const {createAdmissionOperations}=await load('dist/persistence/admission-operations');
 const {createAuthorizer}=await load('dist/persistence/authz');
 const {createArchiveService}=await load('dist/persistence/export');
 const {readAdmissionCurrent}=await load('dist/admission/current');
 const client=await openPglite(resolve(path));
 const store=await openPostgresStore({client,ownsClient:true});
 const authorizer=createAuthorizer(groups.flatMap(g=>[g.submit.grant,g.decide.grant]),{
  tesseraCore:{collectionId:C.collectionId,designatedAuthority:C.curator},
  collections:[A,T].map(g=>({collectionId:g.collectionId,curators:[g.curator]}))
 });
 const opt={store,authorizer,clock};
 const api=F.curatorPublishes(createAdmissionOperations(opt),opt,...groups.map(g=>g.decide));
 function archive(s,action){
  const actor={id:'operator'};
  const grant={id:'backup-'+action,actorId:actor.id,actions:['archive.'+action],recordTypes:'*'};
  return [createArchiveService({store:s,authorizer:createAuthorizer([grant]),clock}),actor,grant];
 }
 async function publish(collection,serial,effectiveFrom=now,prev,expected='succeeded'){
  const p=F.policy({collection,serial,at:now},{effectiveFrom,policyVersion:'2026.'+serial,
   ...(prev?{policyId:prev.policyId,previousRevisionId:prev.revisionId,revisionReason:'Schedule revision.'}:{})});
  const {actor,grant}=collection.decide;
  const r=await api.publishPolicy(actor,grant,{operationRef:'pub-'+serial,record:p});
  assert.equal(code(r),expected,'publication '+serial+' '+code(r));
  return p;
 }
 async function decide(collection,serial,policy){
  const opts={collection,serial,at:now};
  const candidate=F.candidate({...opts,withoutIntake:true});
  const {submit,decide}=collection;
  const s=await api.submit(submit.actor,submit.grant,{operationRef:'sub-'+serial,record:candidate});
  assert.equal(code(s),'succeeded');
  const {decision}=F.decisionSet('registry',{...opts,policy,candidate});
  const before=await count(store);
  const r=await api.decide(decide.actor,decide.grant,{operationRef:'dec-'+serial,record:decision});
  if(code(r)!=='succeeded') assert.equal(await count(store),before);
  return code(r);
 }
 async function selection(s=store){
  const state=await s.read(r=>readAdmissionCurrent(r,now));
  return groups.map(g=>state.currentPolicy(g.collectionId)?.policyVersion.slice(5)??'-').join('/');
 }
 async function backup(label){
  const before=await count(store);
  const [svc,a,g]=archive(store,'export');
  const r=await svc.exportArchive(a,g);
  console.log(label,'export',code(r),before);
  assert.equal(await count(store),before);
  if(code(r)==='archive-invalid'){
   assert.equal(r.archive,undefined);
   return;
  }
  assert.equal(code(r),'succeeded');
  assert.ok(r.archive);
  return r.archive;
 }
 async function restore(label,data){
  const dest=createMemoryStore();
  const [svc,a,g]=archive(dest,'import');
  const before=await count(dest);
  const r=await svc.importArchive(a,g,data);
  console.log(label,'import5',code(r),before,'->',await count(dest),'selected',await selection(dest));
  await dest.close();
 }
 return {store,publish,decide,selection,backup,restore};
}
console.log(key,forms[key],mode);
const old=await open(4);
assert.equal(await count(old.store),'0/0/0/0');
const core=await old.publish(C,1), third=await old.publish(T,2);
const base=await old.publish(A,3), scheduled=await old.publish(A,4,active,base);
const last=await old.publish(A,5,forms[key],mode==='independent'?undefined:scheduled);
assert.equal(await old.store.read(async r=>(await r.listRevisions(0,5))[4].record.effectiveFrom),forms[key]);
if(mode==='used'){
 now=active;
 console.log('r4 at',await old.selection(),'scheduled',await old.decide(A,10,scheduled));
}
const four=await old.backup('r4');
await old.store.close();
const w=await open(5);
const five=await w.backup('r5');
if(five) console.log('same archive',JSON.stringify(four)===JSON.stringify(five));
await w.restore('r4',four);
if(five) await w.restore('r5',five);
else console.log('r5 import5 skipped');
if(key!=='clean'){
 const before=await count(w.store);
 await w.publish(A,6,forms[key],last,'invalid-record');
 assert.equal(before,await count(w.store));
 console.log('r5 write invalid-record',before);
}
if(mode!=='used'){
now='2026-03-01T23:59:59.999Z';
console.log('before',await w.selection(),'base',await w.decide(A,11,base));
}
now=active;
console.log('at',await w.selection(),'scheduled',await w.decide(A,12,scheduled),
 'Core',await w.decide(C,13,core),'third',await w.decide(T,14,third),await count(w.store));
now='2026-03-02T00:00:00.001Z';
console.log('after',await w.selection(),'scheduled',await w.decide(A,15,scheduled));
now='2026-03-03T00:00:00.000Z';
const fix=await w.publish(A,7,now,last);
console.log('repair',await w.selection(),'new',await w.decide(A,16,fix));
const repaired=await w.backup('repaired');
if(repaired) await w.restore('repaired',repaired);
else console.log('repaired import5 skipped');
await w.store.close();
