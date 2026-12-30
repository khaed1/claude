import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const load = p => import(pathToFileURL(process.cwd()+'/'+p));
const F=await load('test/support/admission/fixtures.mjs');
const {createAdmissionOperations}=await load('dist/persistence/admission-operations.js');
const {claimIntake:{admission:privateAPI}}=await load('dist/persistence/intake-state.js');
const {canonicalDigest}=await load('dist/persistence/jcs.js');
const secret='Hidden loader calls evil.example payload 9f8e7d6c5b4a';
const short=r=>r.status+(r.error?'/'+r.error.code:'');
const expect=(r,s)=>{assert.equal(short(r),s);return r};
const R='received', C='conflict/operation-ref-reused', I='invalid/invalid-record',
      D='denied/denied', U='unknown', S='succeeded', X='invalid/invalid-request';
async function run(open,mode,occupied){
  let close;
  const store=await open({after:f=>close=f});
  try {
    const {core:B,other:A,authorizer}=F.collections();
    const op=createAdmissionOperations({store,authorizer,clock:()=>F.AT});
    const call=(m,h,arg)=>op[m](h.actor,h.grant,arg);
    const send=(m,col,record,operationRef='shared')=>call(m,col.submit,{operationRef,record});
    const list=async col=>expect(await call('listHeld',col.decide,{collectionId:col.collectionId}),S).items;
    // ADAPTED (COLL-1 fix): a curator names B's entry by the heldRef its list item shows.
    const act=async(col,operationRef='shared',m='publishHeld')=>{
      const item=(await list(col)).find(i=>i.operationRef===operationRef&&i.actorId===col.submit.actor.id);
      return call(m,col.decide,{operationRef,collectionId:col.collectionId,...(item?.heldRef?{heldRef:item.heldRef}:{})});
    };
    const candidate=(collection,serial,text)=>F.candidate({collection,serial,withoutIntake:true},
      {subject:{kind:'unresolved',description:'Object '+serial},proposedScope:text});
    const a=candidate(A,11,mode==='seal'?secret:'Scope A');
    const b=candidate(B,22,'Scope B');
    const policy=F.policy({collection:B});
    await F.publishIntake(store,{operationRef:'seed',sealed:secret});
    for(const col of [A,B]) expect(await call('publishPolicy',col.decide,
      {operationRef:'policy'+col.number,record:col===B?policy:F.policy({collection:A})}),S);
    const wd=F.decisionSet('withdrawn',{collection:B,candidate:b,serial:32,policy}).decision;
    const request=F.reassessment({collection:B,serial:33});
    if(occupied) expect(await send('submit',A,a),R);
    const before=await list(A);
    if(mode==='withdraw') expect(await send('submit',B,b,'target'),R);
    const [m,record,kind]=mode==='withdraw'?['withdraw',wd,'withdraw']:
      mode==='review'?['reassess',request,'admission-reassessment']:['submit',b,'archive-candidate'];
    const retry=()=>send(m,B,record);
    const changed=()=>send('submit',B,candidate(B,23,'Changed'));
    const malformed=()=>send('submit',B,{...b,extra:1});
    const status=()=>op.status('shared');
    const seq=[await send('submit',B,a),await malformed(),await status(),await retry(),
      await retry(),await changed(),await malformed(),await send(m==='submit'?'reassess':'submit',
      B,m==='submit'?request:b),await retry(),await status()];
    for(const h of [A.submit,B.submit]){
      const collectionId=h.grant.collectionId;
      for(const k of ['listHeld','publishHeld','rejectHeld'])
        seq.push(await call(k,h,k==='listHeld'?{collectionId}:{collectionId,operationRef:'shared'}));
    }
    assert.deepEqual(seq.map(short),[D,I,U,R,R,C,C,C,R,U,D,D,D,D,D,D]);
    assert(!JSON.stringify(seq).includes(secret));
    assert.deepEqual(await list(A),before);
    if(occupied){
      expect(await send('submit',A,a),R);
      expect(await send('submit',A,{...a,proposedScope:'Other'}),C);
    }
    const actorId=B.submit.actor.id, operationRef='shared';
    const digest=await store.read(tx=>privateAPI.heldOther(tx,operationRef,
      canonicalDigest({domain:'held-other',actorId})));
    assert.equal(digest,occupied?canonicalDigest({domain:'admission',actorId,action:'admission.submit',
      collectionId:B.collectionId,operationRef,request:{kind,request:{record,operationRef}}}):null);
    const rows=await list(B);
    // ADAPTED: was occupied?undefined:record (the defect). Now B's request is kept and listed in both.
    const listedB=rows.find(i=>i.operationRef==='shared'&&i.actorId===B.submit.actor.id);
    assert.deepEqual(listedB?.record,record);
    const state=async()=>[...(await list(A)),...(await list(B))].map(i=>
      (i.actorId===actorId?'B':'A')+'/'+i.operationRef+'/'+i.state).join(',');
    const initial=await state();
    const publicB=()=>store.read(async tx=>!!await tx.revision(b.revisionId));
    assert.equal(await publicB(),false);
    let result;
    if(mode==='follow'){
      const follow=()=>send('withdraw',B,wd,'followup');
      seq.push(await follow(),await follow(),await op.status('followup'),await retry());
      assert.deepEqual(seq.slice(-4).map(short),[R,R,U,R]);
      result='withdraw after submit';
    } else
    if(mode==='withdraw'){
      const pub=expect(await act(B,'target'),X); // ADAPTED: was occupied?S:X
      assert.equal(await publicB(),false); // ADAPTED: was occupied
      expect(await retry(),R);
      result='target publish='+short(pub)+' publicB='+await publicB()+' retry=received';
    } else if(mode==='review'){
      const reject=expect(await act(B,'shared','rejectHeld'),S); // ADAPTED: was occupied?X:S
      expect(await retry(),R);
      result='B curator reject='+short(reject)+' retry=received';
    } else {
      const pub=expect(await act(B),S); // ADAPTED: was occupied?X:S
      // ADAPTED: A's entry can no longer take the reference B's publication took.
      const owner=occupied?await act(A):null;
      if(owner) assert.notEqual(owner.status,'succeeded');
      const lookup=expect(await status(),S); // ADAPTED: was occupied&&seal?U:S
      assert(!JSON.stringify(lookup).includes(secret));
      assert.equal(lookup.receipt.actorId,B.submit.actor.id); // ADAPTED: was (occupied?A:B)
      expect(await retry(),R);expect(await changed(),C);
      if(occupied) expect(await send('submit',A,a),R);
      assert.equal(await publicB(),true); // ADAPTED: was !occupied
      const fresh=await send('submit',B,b,'fresh');
      expect(fresh,R);
      const follow=await act(B,'fresh');
      expect(follow,'conflict/stale-revision'); // ADAPTED: was occupied?S:stale
      result='publish B='+short(pub)+' A='+(owner?short(owner):'-')+' status='+short(lookup)+'/'+(lookup.receipt?.actorId??'-')
        +' B retry=received changed=conflict fresh='+short(fresh)+'/'+short(follow);
    }
    const end=await state();
    console.log(mode,occupied?'occupied':'free',initial,'digestOnly='+!!digest,result,'end='+end);
    // ADAPTED: B's own entries end in the same states on a free and an occupied reference.
    return {seq,b:end.split(',').filter(x=>x.startsWith('B/')).join(',')};
  } finally {await close()}
}
for(const open of [F.openMemory,F.openPgliteStore]){
  console.log(open.name);
  for(const mode of ['submit','seal','review','withdraw','follow']){
    const freeRun=await run(open,mode,false), takenRun=await run(open,mode,true);
    const free=freeRun.seq, taken=takenRun.seq;
    assert.deepEqual(taken,free);
    assert.equal(takenRun.b,freeRun.b); // ADAPTED: B's work and effects match
    console.log(mode,'B end states equal:',freeRun.b);
    if(mode==='submit'&&open===F.openMemory) console.log('reply examples',JSON.stringify(free.slice(0,6)));
    console.log(mode,'equal full replies',free.map(short).join(' '));
  }
}
