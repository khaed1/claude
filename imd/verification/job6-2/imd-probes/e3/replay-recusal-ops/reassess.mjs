import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [, , root, backend] = process.argv;
assert(['memory','pglite'].includes(backend));
const load = p => import(pathToFileURL(resolve(root,p)).href);
const F = await load('test/support/admission/fixtures.mjs');
const {createAdmissionOperations} = await load('dist/persistence/admission-operations.js');
const {createAuthorizer} = await load('dist/persistence/authz.js');
const close = [], t = {after: fn => close.push(fn)};
const store = await (backend === 'memory' ? F.openMemory(t) : F.openPgliteStore(t));
try {
  const {other: collection, admission, grants} = F.collections();
  const {submit:S, decide:B, collectionId} = collection;
  const A = {actor:{id:'A'}, grant:{...B.grant,id:'A-decide',actorId:'A'}};
  admission.collections[0].curators.push('A');
  const api = createAdmissionOperations({store, authorizer:createAuthorizer([...grants,A.grant],admission), clock:()=>F.AT});
  async function call(method, who, operationRef, record) {
    const r = await api[method](who.actor,who.grant,record ? {operationRef,record} : {operationRef,collectionId});
    return r.error?.code ?? r.status;
  }
  async function item(who, ref) {
    const l = await api.listHeld(who.actor,who.grant,{collectionId,limit:100});
    return l.items.find(x=>x.operationRef===ref);
  }
  const snap = () => store.read(async r=>JSON.stringify([await r.counts(),(await r.listRevisions(0,100)).map(x=>x.sha256)]));
  const ok='succeeded', denied='denied';
  const policy=F.policy({collection,serial:1});
  assert.equal(await call('publishPolicy',B,'policy',policy),ok);
  const candidate = serial => F.candidate({collection,serial,withoutIntake:true});
  const X=candidate(2), H=candidate(3);
  assert.notEqual(X.candidateId,H.candidateId);
  assert.deepEqual(X.subject,H.subject);
  assert.equal(await call('submit',S,'X',X),'received');
  assert.equal(await call('publishHeld',B,'X'),ok);
  const review=F.review({collection,policy,candidate:X,serial:4},{
    assessments:[],reviewers:[{actorId:'panel'}],recordedBy:{actorId:'A',basis:'Charter.'},
    recusals:[{actorId:'A',conflict:'Employee.',scope:'This model.',replacement:{kind:'pending'}}]});
  assert.equal(await call('review',A,'recuse',review),ok);
  assert.equal(await call('submit',S,'H',H),'received');
  assert.equal((await item(B,'H')).state,'held');
  assert.equal(await item(A,'H'),undefined);
  assert.equal(await call('rejectHeld',A,'H'),denied);
  console.log(backend,'ok same description, distinct candidates. A recused on X, H hidden, rejection denied, peer sees H held');
  // Preconstruct the exact decision B will later commit. It is absent at receipt.
  const decision=F.decision({collection,policy,candidate:H,serial:5,outcome:'deferred'});
  const request = serial => F.reassessment({collection,decision,serial});
  const before=await snap();
  for (const [ref,n] of [['early',6],['twin',7]]) {
    const r=request(n);
    assert.equal(await call('reassess',S,ref,r),'received');
    const seen=await item(A,ref);
    assert.equal(seen?.state,'held');
    assert.deepEqual(seen.record,r);
    assert.equal((await item(B,ref)).state,'held');
  }
  assert.equal(await call('rejectHeld',A,'early'),ok);
  assert.equal((await item(B,'early')).state,'rejected');
  assert.equal(await snap(),before);
  console.log('ok DEFECT RO-1 unpublished H: A sees both full reassessments, rejects early, peer sees rejected, public snapshot unchanged');
  assert.equal(await call('publishHeld',B,'H'),ok);
  assert.equal(await item(A,'twin'),undefined);
  assert.equal(await call('rejectHeld',A,'twin'),denied);
  assert.equal((await item(B,'twin')).state,'held');
  console.log('ok H published before decision: same twin hidden, A reject denied, peer sees held');
  assert.equal(await call('decide',B,'defer',decision),ok);
  assert.equal(await call('publishHeld',B,'early'),'invalid-request');
  assert.equal(await call('publishHeld',B,'twin'),ok);
  console.log('ok peer commits pinned deferral, publication of rejected early invalid-request, surviving twin published');
  assert.equal(await call('reassess',S,'late',request(8)),'received');
  assert.equal(await item(A,'late'),undefined);
  assert.equal(await call('rejectHeld',A,'late'),denied);
  assert.equal(await call('publishHeld',A,'late'),denied);
  assert.equal(await call('publishHeld',B,'late'),ok);
  console.log('ok fresh published-candidate control: hidden, A reject and publish denied, peer publishes');
} finally { for (const fn of close) await fn(); }
