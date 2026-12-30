// Independent RR-1 boundary/control probe. Run: node boundary.mjs <candidate-root> [memory|pglite|all]
// Dependencies: Node 24.21.0; candidate's vendored npm dependencies and compiled dist.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(process.argv[2] ?? '.');
const imp = p => import(pathToFileURL(resolve(root, p)).href);
const fx = await imp('test/support/admission/fixtures.mjs');
const { openPglite } = await imp('test/support/persistence/pglite.mjs');
const { createMemoryStore } = await imp('dist/persistence/memory-store.js');
const { openPostgresStore } = await imp('dist/persistence/postgres/index.js');
const { createAuthorizer } = await imp('dist/persistence/authz.js');
const { createAdmissionCuration } = await imp('dist/persistence/admission-curation.js');
const { createAdmissionOperations } = await imp('dist/persistence/admission-operations.js');
const { createArchiveService } = await imp('dist/persistence/export.js');
const { ARCHIVE_FILES } = await imp('dist/persistence/contracts.js');
const { canonicalDigest, canonicalize, sha256Hex } = await imp('dist/persistence/jcs.js');
const AT = fx.AT;
const PAST = '2000-01-01T00:00:00.000Z';
const FUTURE_CLOCK = '2100-01-01T00:00:00.000Z';
const FUTURE_ACT = '2099-01-01T00:00:00.000Z';
const EQUAL9 = '2026-03-01T10:00:00.000000000Z';
const BEFORE = '2026-03-01T09:59:59.999999999Z';
const AFTER = '2026-03-01T10:00:00.000000001Z';
const actor = { id: 'backup' };
const grant = { id: 'backup', actorId: actor.id, recordTypes: '*', actions: ['archive.import', 'archive.export'] };
const auth = createAuthorizer([grant]);
const service = (store, at = AT) => createArchiveService({ store, authorizer: auth, clock: () => at });
const open = async b => b === 'memory' ? createMemoryStore() : openPostgresStore({ client: await openPglite(), ownsClient: true });
const state = s => s.read(async r => ({ counts: await r.counts(), rows: await r.listRevisions(0,10000),
  operations: await r.listOperations(0,10000), events: await r.listEvents(0,10000) }));
const parse = a => ARCHIVE_FILES.map(n => a.files[n].trimEnd().split('\n').map(JSON.parse));
const find = (rows, type) => { const r = rows.find(r => r.recordType === type); assert.ok(r,type); return r; };
function rehash(a, change) {
  const [rows, ops, events] = parse(a);
  change(rows, ops, events);
  for (const r of rows) r.sha256 = canonicalDigest(r.record);
  for (const o of ops) {
    const group = rows.slice(o.events.first-1,o.events.last);
    const request = { operationRef:o.operationRef, type:o.type, records:group.map(r=>r.record),
      expectedHeads:Object.fromEntries(group.map(r=>[r.subjectId,r.previousRevisionId])), evidenceRef:events[o.events.first-1].evidenceRef };
    o.requestDigest = canonicalDigest({ actorId:o.actorId, request });
  }
  const files = {};
  const entries = ARCHIVE_FILES.map((name,i) => {
    const items = [rows,ops,events][i]; files[name] = items.map(x=>canonicalize(x)+'\n').join('');
    return { name, lines:items.length, bytes:Buffer.byteLength(files[name]), sha256:sha256Hex(files[name]) };
  });
  return { files, manifest:canonicalize({ ...JSON.parse(a.manifest), files:entries })+'\n' };
}
let total = 0;
function pass(b, label, expected, observed, effect) {
  assert.equal(observed, expected, label); total++;
  console.log(`${b} ${label}: expected=${expected} observed=${observed}; ${effect}`);
}
const fields = [
 ['archive-candidate','submittedAt'], ['admission-assessment','assessedAt'], ['admission-review','reviewedAt'],
 ['access-determination','determinedAt'], ['admission-decision','decidedAt'],
 ['core-archive-record','createdAt'], ['registry-archive-record','createdAt'], ['admission-reassessment','openedAt']
];
async function baseline(b) {
  const s = await open(b);
  try {
    const {core,authorizer} = fx.collections();
    const options = {store:s,authorizer,clock:()=>AT};
    const c = fx.curatorPublishes(createAdmissionCuration(options),options,core.decide);
    const d = createAdmissionOperations(options);
    const run = await fx.publishIntake(s);
    const set = fx.decisionSet('both',{run});
    const a = fx.assessment({run,policy:set.policy,candidate:set.candidate});
    const v = fx.review({run,policy:set.policy,candidate:set.candidate,assessment:a});
    const q = fx.reassessment({decision:set.decision});
    const call = (method,h,record,ref) => method(h.actor,h.grant,{operationRef:ref,record});
    const writes = [
      ['policy',c.publishPolicy,core.decide,set.policy,null],
      ['submit',c.submit,core.submit,set.candidate,'submittedAt'],
      ['determine',c.determine,core.determine,set.determination,'determinedAt'],
      ['assess',c.assess,core.decide,a,'assessedAt'],
      ['review',c.review,core.decide,v,'reviewedAt'],
      ['decide',d.decide,core.decide,set.decision,'decidedAt'],
      ['reassess',c.reassess,core.submit,q,'openedAt']
    ];
    for (const [label,method,h,record,key] of writes) {
      if (key) {
        const before = await state(s);
        const bad = await call(method,h,{...record,[key]:AFTER},'bad-'+label);
        assert.deepEqual(await state(s),before);
        pass(b,'LIVE '+label+' +1ns','invalid-record',bad.error?.code,'public ledger unchanged');
      }
      const ok = await call(method,h,record,label);
      assert.equal(ok.status,'succeeded',JSON.stringify(ok));
      assert.equal(ok.receipt.committedAt,AT);
    }
    // Future effectiveFrom is a schedule, not an act time. Publish it last so it
    // does not change any earlier act's policy basis.
    const scheduled = fx.policy({serial:2},{effectiveFrom:FUTURE_ACT});
    const ok = await call(c.publishPolicy,core.decide,scheduled,'scheduled');
    pass(b,'LIVE scheduled effectiveFrom','succeeded',ok.status,'one policy appended; receipt='+ok.receipt.committedAt);
    const out = await service(s).exportArchive(actor,grant);
    assert.equal(out.status,'succeeded',JSON.stringify(out));
    const [rows,ops] = parse(out.archive);
    for(const [type,key] of fields) {
      const r=find(rows,type), o=ops.find(o=>o.operationRef===r.operationRef);
      assert.equal(r.record[key],AT); assert.equal(o.committedAt,AT);
    }
    assert.deepEqual(rehash(out.archive,()=>{}),out.archive);
    return out.archive;
  } finally { await s.close(); }
}
async function restore(b,label,archive,at,expected) {
  const s = await open(b);
  try {
    const before = await state(s);
    const api = service(s,at);
    const r = await api.importArchive(actor,grant,archive);
    const code = r.status==='succeeded' ? r.status : r.error?.code;
    assert.equal(code,expected,JSON.stringify(r));
    const after = await state(s);
    if(expected==='succeeded') {
      assert.deepEqual(after.counts,JSON.parse(archive.manifest).counts);
      const exported = await api.exportArchive(actor,grant);
      assert.equal(exported.status,'succeeded'); assert.deepEqual(exported.archive,archive);
      pass(b,label,expected,code,'re-export identical; '+JSON.stringify(after.counts));
    } else {
      assert.deepEqual(after,before);
      pass(b,label,expected,code,'zero revisions/subjects/operations/events');
    }
  } finally { await s.close(); }
}
for(const b of (process.argv[3]??'all')==='all' ? ['memory','pglite'] : [process.argv[3]]) {
  const base = await baseline(b);
  for(const [name,clock] of [['past',PAST],['same',AT],['later',FUTURE_CLOCK]]) {
    await restore(b,'CONTROL baseline importClock='+name,base,clock,'succeeded');
    const changed = rehash(base,rows=>{find(rows,'admission-decision').record.decidedAt=FUTURE_ACT;});
    await restore(b,'CLOCK decision=2099 receipt=2026 importClock='+name,changed,clock,'archive-invalid');
  }
  for(const [type,key] of fields) {
    for(const [name,value,expected] of [['equal9',EQUAL9,'succeeded'],['minus1ns',BEFORE,'succeeded'],
      ['plus1ns',AFTER,'archive-invalid'],['2099',FUTURE_ACT,'archive-invalid']]) {
      const changed = rehash(base,rows=>{find(rows,type).record[key]=value;});
      await restore(b,`${type}.${key} ${name}`,changed,AT,expected);
    }
  }
}
console.log(`SUMMARY ${total} labeled cases passed`);
