import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const load=(root,file)=>import(pathToFileURL(resolve(root,file)))
const moduleSet=async root=>({
 F:await load(root,'test/support/admission/fixtures.mjs'),
 P:await load(root,'dist/persistence/index.js')
})
const now=await moduleSet('.'), old=await moduleSet(process.argv[2])
const {F,P}=now, clock=()=>F.AT
const ok='succeeded', bad='invalid-record', ai='archive-invalid'
const code=x=>x.error?.code??x.status
const counts=s=>s.read(r=>r.counts())
const get=(s,id)=>s.read(async r=>(await r.revision(id))?.record)
const grant={id:'transfer',actorId:'keeper',actions:['archive.export','archive.import'],recordTypes:'*'}
const actor={id:grant.actorId}
const svc=(p,store)=>p.createArchiveService({store,clock,authorizer:p.createAuthorizer([grant])})
const dump=(p,s)=>svc(p,s).exportArchive(actor,grant)
const restore=(p,s,a)=>svc(p,s).importArchive(actor,grant,a)
const {openPglite}=await load('.','test/support/persistence/pglite.mjs')
const adapter=async (root,client)=>{
 const {openPostgresStore}=await load(root,'dist/persistence/postgres/index.js')
 return openPostgresStore({client})
}
async function test(name,want,legacy=false,shape='core'){
 const cleanup=[], t={after:f=>cleanup.push(f)}
 try {
 const lib=legacy?old:now
 const client=await openPglite()
 t.after(()=>client.close())
 const s=await adapter('.',client)
 t.after(()=>s.close())
 const writer=legacy?await adapter(process.argv[2],client):s
 if(legacy) t.after(()=>writer.close())
 const {core,other,grants,admission}=lib.F.collections()
 const rogue={actor:other.decide.actor,grant:{...other.decide.grant,id:'extra',collectionId:core.collectionId}}
 const opts=p=>({store:p===P?s:writer,clock,authorizer:p.createAuthorizer([...grants,rogue.grant],admission)})
 const api=lib.F.curatorPublishes(lib.P.createAdmissionOperations(opts(lib.P)),opts(lib.P),core.decide)
 const live=P.createAdmissionOperations(opts(P))
 const send=(a,m,record,h=core.decide,operationRef=m)=>a[m](h.actor,h.grant,{operationRef,record})
 async function setup(m,r,h){
  const res=await send(api,m,r,h)
  assert.equal(code(res),ok,JSON.stringify(res.error))
 }
 const run=name==='bareOld'?await old.F.publishIntake(writer):await F.publishIntake(s)
 const set=F.decisionSet(shape,{run,collection:core})
 const {policy,candidate,determination}=set
 await setup('publishPolicy',policy)
 await setup('submit',candidate,core.submit)
 if(determination) await setup('determine',determination,core.determine)
 const ctx={run,collection:core,candidate,policy,determination}
 const d=structuredClone(set.decision)
 const body=d.disposition.replacement??d.disposition
 if(shape==='superseded') await setup('decide',set.prior)
 const a=F.assessment(ctx,name==='dissent'?{
   evaluation:{kind:'eligibility',outcome:'ineligible',criteria:[
    {clauseKey:'significance',result:'not-met',note:'No citations found.'}]},
   rationale:'No citations found.'}:{})
 const pin={admissionAssessmentId:a.admissionAssessmentId,admissionAssessmentRevisionId:a.revisionId}
 const opaque={kind:'evidence',evidenceId:F.id('evidence',9876)}
 d.evidence=[]; d.rationale='Proceed.'
 let who=core.decide
 switch(name){
 case 'direct': case 'dissent': case 'dangling':
  if(name==='dissent') d.rationale='I disagree. The survey cites this release.'
  if(name!=='dangling') await setup('assess',a)
  d.assessments=[pin]; break
 case 'review': case 'emptyReview': {
  if(name==='review') await setup('assess',a)
  const r=F.review({...ctx,assessment:a},name==='review'?{}:{assessments:[]})
  await setup('review',r)
  d.reviews=[{reviewId:r.reviewId,reviewRevisionId:r.revisionId}]; break
 }
 case 'otherRun': d.evidence=[(await F.publishIntake(s,{operationRef:'second'})).completeness]; break
 case 'mixedId': d.evidence=[{...run.completeness,recordId:F.id('completeness-assessment',55)}]; break
 case 'bareOld': case 'opaque': d.evidence=[opaque]; break
 case 'prose': d.evidence=[opaque]; d.rationale='External assessment EXT-1 supports admission.'; break
 case 'none': break
 default:
  d.evidence=[run.completeness]
  if(name==='submitter') who=core.submit
  if(name==='outsider'){
   who=rogue
   d.authority={...d.authority,actorId:who.actor.id,capabilityId:who.grant.id}
  }
  if(name==='misbound') d.authority={...d.authority,actorId:other.decide.actor.id}
 }
 const before=await counts(s)
 const decide=(service,record=d,h=who,ref='result')=>send(service,'decide',record,h,ref)
 const ans=await decide(api)
 const after=await counts(s)
 const delta=['revisions','operations','events'].map(k=>after[k]-before[k]).join('/')
 let line=[legacy?'R4':'R5',name,shape,want,code(ans),delta]

 assert.equal(code(ans),want,JSON.stringify(ans.error))
 const target=body.core?.archiveRecord??body.registry.archiveRecord
 const view=service=>service.getArchiveRecord(target.archiveRecordId,{asOf:F.AT})
 const receipt=await s.read(r=>r.operation('result'))
 if(want!==ok){
  assert.deepEqual(after,before)
  assert.ok(!receipt)
  assert.ok(!await get(s,d.revisionId))
  for(const part of [body.core,body.registry].filter(Boolean)){
   assert.ok(!await get(s,part.archiveRecord.archiveRecordRevisionId))
   assert.equal(await live.getArchiveRecord(part.archiveRecord.archiveRecordId,{asOf:F.AT}),null)
  }
  const corrected=await decide(live,set.decision,core.decide)
  assert.equal(code(corrected),ok,JSON.stringify(corrected.error))
  line.push('absent retry='+code(corrected))
 } else {
  assert.ok(receipt)
  assert.deepEqual(await get(s,d.revisionId),d)
  const v=await view(live)
  assert.ok(v.current)
  assert.equal(v.currentDecision.decisionRevisionId,d.revisionId)
  if(body.core) assert.equal(v.latestAccess.result,'allowed')
  line.push('current/'+(v.latestAccess?.result??'-'))
  const source=await dump(lib.P,writer)
  assert.equal(code(source),ok,JSON.stringify(source.error))
  const copy=F.openMemory(t)
  const initial=await counts(copy)
  const imported=await restore(P,copy,source.archive)
  // (adapted, RMA) a Registry admission needs the same basis, so an older build's bare one is refused too.
  const incompatible=legacy&&['bareOld','opaque','prose','emptyReview','otherRun'].includes(name)&&!!(body.core||body.registry)
  assert.equal(code(imported),incompatible?ai:ok,JSON.stringify(imported.error))
  line.push('export=ok import5='+code(imported))
  if(incompatible){
   assert.deepEqual(await counts(copy),initial)
   assert.ok(!await get(copy,d.revisionId))
   const control=old.F.openMemory(t)
   assert.equal(code(await restore(old.P,control,source.archive)),ok)
   assert.deepEqual(await get(control,d.revisionId),d)
   line.push('empty import4=ok')
   const result=await dump(P,s)
   assert.equal(code(result),ai)
   assert.ok(!result.archive)
   assert.deepEqual(await counts(s),after)
   line.push('export5='+code(result)+'/no-file')
   const retry=await decide(live)
   assert.equal(retry.replayed,true,JSON.stringify(retry.error))
   assert.deepEqual(await counts(s),after)
   line.push('replayed')
   if(name==='opaque'&&shape==='core'){
    const next=F.decisionSet('core',{...ctx,prior:d,serial:2}).decision
    const fix=await decide(live,next,core.decide,'correction')
    assert.equal(code(fix),ok,JSON.stringify(fix.error))
    assert.deepEqual(await get(s,d.revisionId),d)
    assert.equal((await view(live)).current,false)
    const nv=await live.getArchiveRecord(next.disposition.core.archiveRecord.archiveRecordId,{asOf:F.AT})
    assert.ok(nv.current)
    const again=await dump(P,s)
    assert.equal(code(again),ai)
    line.push('linked=ok old-current=false new-current=true export5='+code(again))
   }
  } else {
   assert.deepEqual(await counts(copy),after)
   assert.deepEqual(await get(copy,d.revisionId),d)
   assert.deepEqual(await get(copy,target.archiveRecordRevisionId),await get(s,target.archiveRecordRevisionId))
   assert.equal(code(await dump(P,s)),ok)
   line.push('equal')
  }
 }
 console.log(line.join(' '))
 } finally {for(const f of cleanup.reverse()) await f()}
}
await test('bareOld',ok,true)
for(const name of ['none','dangling']) await test(name,bad,true)
for(const name of ['complete','direct','dissent','review','none','dangling','opaque','prose','emptyReview',
 'otherRun','mixedId','submitter','outsider','misbound']){
 await test(name,['complete','direct','dissent','review'].includes(name)?ok:
 ['submitter','outsider','misbound'].includes(name)?'denied':bad)
}
for(const name of ['complete','direct','dissent','review','opaque','prose','emptyReview','otherRun']) await test(name,ok,true)
for(const shape of ['both','partial','superseded','registry']){
 await test('opaque',bad,false,shape) // (adapted, RMA) registry too
 await test('opaque',ok,true,shape)
}

async function reopen(valid){
 const client=await openPglite()
 const r4=await adapter(process.argv[2],client)
 const {core,authorizer}=old.F.collections()
 const opts={store:r4,authorizer,clock}
 const api=old.F.curatorPublishes(old.P.createAdmissionOperations(opts),opts,core.decide)
 const run=await old.F.publishIntake(r4)
 const {policy,candidate,determination,decision}=old.F.decisionSet('core',{run,collection:core})
 const ctx={run,collection:core,policy,candidate,determination}
 async function put(m,record,h=core.decide){
  const res=await api[m](h.actor,h.grant,{operationRef:m,record})
  assert.equal(code(res),ok)
 }
 await put('publishPolicy',policy)
 await put('submit',candidate,core.submit)
 await put('determine',determination,core.determine)
 const d=structuredClone(decision)
 if(valid){
  const a=old.F.assessment(ctx)
  await put('assess',a)
  d.assessments=[{admissionAssessmentId:a.admissionAssessmentId,admissionAssessmentRevisionId:a.revisionId}]
 }
 await put('decide',d)
 const backup=await dump(old.P,r4)
 assert.equal(code(backup),ok)
 const original=await counts(r4)
 await r4.close()
 const r5=await adapter('.',client)
 const target=P.createMemoryStore()
 try {
  const handles=F.collections()
  const live=P.createAdmissionOperations({store:r5,authorizer:handles.authorizer,clock})
  const archiveId=d.disposition.core.archiveRecord.archiveRecordId
  const view=()=>live.getArchiveRecord(archiveId,{asOf:F.AT})
  const v=await view()
  assert.ok(v.current)
  assert.equal(v.latestAccess.result,'allowed')
  assert.deepEqual(await get(r5,d.revisionId),d)
  const snapshot=await dump(P,r5)
  assert.equal(code(snapshot),valid?ok:ai)
  const wrong=await svc(P,target).importArchive(core.decide.actor,grant,backup.archive)
  assert.equal(code(wrong),'denied')
  assert.equal((await counts(target)).operations,0)
  const restoreResult=await restore(P,target,backup.archive)
  assert.equal(code(restoreResult),valid?ok:ai)
  const n=await counts(target)
  assert.equal(n.revisions,valid?original.revisions:0)
  const next=F.decisionSet('core',{...ctx,prior:d,serial:3}).decision
  const h=handles.core.decide
  const refused=await live.decide(h.actor,h.grant,{operationRef:'fresh',record:next})
  assert.equal(code(refused),bad)
  assert.deepEqual(await counts(r5),original)
  assert.deepEqual(await view(),v)
  console.log('reopen',valid?'direct':'opaque','current/allowed','export5='+code(snapshot),
    'wrongActor='+code(wrong),'import5='+code(restoreResult),'revisions='+n.revisions,
    'newUnbased='+code(refused),'prior-unchanged')
 } finally {await target.close();await r5.close();await client.close()}
}
await reopen(true)
await reopen(false)
