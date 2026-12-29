// e3 reference-consistency probe. Usage: node probe.mjs <built checkout of 1bf63b5> [memory|pglite]
// Each line: KIND name / observed. Exit 0 = ran to the end (observations printed, not asserted); exit 1 = setup crash.
// A line prefixed "MATCH" means the observation equals the expectation written beside it; "DIFF" means it does not.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [root, kind = 'memory'] = process.argv.slice(2);
const load = p => import(pathToFileURL(path.resolve(root, p)).href);
const F = await load('test/support/admission/fixtures.mjs');
const { createAdmissionOperations } = await load('dist/persistence/admission-operations.js');
const { createAuthorizer } = await load('dist/persistence/authz.js');
const { createOperations } = await load('dist/persistence/operations.js');
const { createArchiveService, restoreArchive } = await load('dist/persistence/export.js');
const { createMemoryStore } = await load('dist/persistence/memory-store.js');
const { openPostgresStore } = await load('dist/persistence/postgres/index.js');
const { openPglite } = await load('test/support/persistence/pglite.mjs');
const { id, rev, AT } = F, clock = () => AT;
const M = n => id('model', n), V = n => id('model-version', n), RA = n => id('release-assertion', n), S = n => id('source', n);
const code = r => ['succeeded', 'received'].includes(r?.status) ? r.status : r?.error?.code ?? r?.status;
const T = id('collection', 1);
const h = (action, actorId) => ({ actor: { id: actorId }, grant: { id: `g-${action}-${actorId}`, actorId, actions: [action], recordTypes: '*', collectionId: T } });
const steward = { number: 1, collectionId: T, curator: 'steward', submit: h('admission.submit', 'submitter'), decide: h('admission.decide', 'steward'), determine: h('access.determine', 'steward') };
const authorizer = createAuthorizer([steward.submit, steward.decide, steward.determine].map(x => x.grant), { tesseraCore: { collectionId: T, designatedAuthority: 'steward' }, collections: [] });
const registrar = { id: 'registrar' }, regGrant = { id: 'reg', actorId: 'registrar', recordTypes: '*', actions: ['records.create', 'records.revise'] };
const expGrant = { id: 'exp', actorId: 'registrar', recordTypes: '*', actions: ['archive.export'] };
let n = 0;
function line(k, name, expected, observed) { console.log(`${expected === observed ? 'MATCH' : 'DIFF'} ${k} ${name}\n  observed: ${observed}\n  expected: ${expected}`); }

async function world() {
  const store = kind === 'pglite' ? await openPostgresStore({ client: await openPglite(), ownsClient: true }) : createMemoryStore();
  const api = createAdmissionOperations({ store, authorizer, clock }), ops = createOperations({ store, authorizer: createAuthorizer([regGrant]), clock });
  const call = async (m, hh, record) => { const operationRef = `op-${++n}`; return { ...await api[m](hh.actor, hh.grant, { operationRef, record }), operationRef }; };
  const s = { schemaVersion: '1' };
  const ts = src => ({ value: '2026-02-01T00:00:00Z', qualifier: 'exact', sourceId: src });
  const records = [
    { ...s, recordType: 'source', sourceId: S(1), revisionId: rev(520), sourceType: 'unknown' },
    ...[1, 2].flatMap(i => [{ ...s, recordType: 'model', modelId: M(i), revisionId: rev(500 + i), name: `Model ${i}` },
      { ...s, recordType: 'model-version', modelVersionId: V(i), revisionId: rev(510 + i), modelId: M(i) }]),
    { ...s, recordType: 'model-version', modelVersionId: V(3), revisionId: rev(513), modelId: 'unresolved' },
    { ...s, recordType: 'artifact', artifactId: id('artifact', 1), revisionId: rev(540), scope: 'whole-file', fingerprints: [{ algorithm: 'sha-256', digest: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' }], byteLength: 3, memberships: [], derivation: 'unknown', derivedFrom: [], disclosureClassification: 'unknown' },
    { ...s, recordType: 'release-assertion', releaseAssertionId: RA(1), revisionId: rev(530), sourceId: S(1), status: 'asserted',
      assertedAt: ts(S(1)), label: 'v1', eventTime: ts(S(1)), modelVersionId: V(1), artifactIds: [id('artifact', 1)] }];
  const w = await ops.write(registrar, regGrant, { operationRef: 'identity', type: 'records.create', records,
    expectedHeads: Object.fromEntries(records.map(r => [r.modelVersionId && r.recordType === 'model-version' ? r.modelVersionId : (r.releaseAssertionId ?? r.artifactId ?? r.sourceId ?? r.modelId), null])) });
  if (w.status !== 'succeeded') throw new Error('identity setup: ' + JSON.stringify(w).slice(0, 600));
  const policy = F.policy({ collection: steward, serial: 1 });
  const p = await call('publishPolicy', steward.decide, policy); if (p.status !== 'succeeded') throw new Error('policy ' + code(p));
  const publish = async ref => code(await api.publishHeld(steward.decide.actor, steward.decide.grant, { operationRef: ref, collectionId: T }));
  const submit = async (serial, subject) => { const c = F.candidate({ collection: steward, serial, withoutIntake: true }, { subject });
    const r = await call('submit', steward.submit, c); return { c, pub: await publish(r.operationRef) }; };
  return { store, api, call, policy, publish, submit };
}
async function stored(store, rid) { return store.read(async r => (await r.head(rid)) ? 'stored' : 'absent'); }
async function restore(store) {
  const out = await createArchiveService({ store, authorizer: createAuthorizer([expGrant]), clock }).exportArchive(registrar, expGrant);
  const copy = createMemoryStore(); let res;
  try { await restoreArchive(copy, out.archive); res = 'restored'; } catch (e) { res = `refused ${e.code}`; }
  await copy.close(); return res;
}
async function fullDecide(w, c, serial) {
  const set = F.decisionSet('registry', { collection: steward, serial, policy: w.policy, candidate: c });
  const d = await w.call('decide', steward.decide, set.decision); return { set, d: code(d) };
}
console.log(`store=${kind} node=${process.version}\nIdentity: V1->M1, V2->M2, V3->modelId "unresolved"; RA1 names V1. Tessera Core collection T, designated authority steward.`);

// R1 releaseAssertionId of V1 cited with model M2 / version V2
{ const w = await world(); const { c, pub } = await w.submit(2, { kind: 'resolved', modelId: M(2), modelVersionId: V(2), releaseAssertionId: RA(1) });
  const { d } = pub === 'succeeded' ? await fullDecide(w, c, 2) : { d: 'unreachable' };
  line('DEFECT?', 'R1 subject M2/V2 + releaseAssertion RA1 (which names V1): publish/decide/restore', 'succeeded/succeeded/restored', `${pub}/${d}/${await restore(w.store)}`);
  const w2 = await world(); const ok = await w2.submit(2, { kind: 'resolved', modelId: M(1), modelVersionId: V(1), releaseAssertionId: RA(1) });
  line('CONTROL', 'R1c consistent M1/V1/RA1 publish', 'succeeded', ok.pub); await w.store.close(); await w2.store.close(); }

// R2 version whose modelId is unresolved, named under resolved model M2
{ const w = await world(); const { c, pub } = await w.submit(2, { kind: 'resolved', modelId: M(2), modelVersionId: V(3) });
  const { d } = pub === 'succeeded' ? await fullDecide(w, c, 2) : { d: 'unreachable' };
  line('DEFECT?', 'R2 subject M2/V3 (V3.modelId="unresolved"): publish/decide/restore', 'succeeded/succeeded/restored', `${pub}/${d}/${await restore(w.store)}`); await w.store.close(); }

// R3 review of Y citing an assessment recorded for X
{ const w = await world(); const x = await w.submit(1, { kind: 'resolved', modelId: M(1) }), y = await w.submit(2, { kind: 'resolved', modelId: M(2) });
  const ax = F.assessment({ collection: steward, serial: 1, policy: w.policy, candidate: x.c });
  const ra = code(await w.call('assess', steward.decide, ax));
  const ry = F.review({ collection: steward, serial: 2, policy: w.policy, candidate: y.c, assessment: ax });
  line('CONTROL', 'R3 assess X, then review of Y citing X\'s assessment', 'succeeded then invalid-record', `${ra} then ${code(await w.call('review', steward.decide, ry))}`);
  // R4 decision of Y citing a review of X
  const rx = F.review({ collection: steward, serial: 1, policy: w.policy, candidate: x.c, assessment: ax });
  const rrx = code(await w.call('review', steward.decide, rx));
  const set = F.decisionSet('registry', { collection: steward, serial: 2, policy: w.policy, candidate: y.c });
  const dec = { ...set.decision, reviews: [{ reviewId: rx.reviewId, reviewRevisionId: rx.revisionId }] };
  const rd = code(await w.call('decide', steward.decide, dec));
  line('CONTROL', 'R4 review X, then decision of Y citing X\'s review (field "reviews" if the schema has it)', 'succeeded then invalid-record', `${rrx} then ${rd}`);
  // R5 reassessment of Y naming X's decision
  const dx = await fullDecide(w, x.c, 1);
  const re = F.reassessment({ collection: steward, serial: 3, decision: dx.set.decision }, { candidate: { candidateId: y.c.candidateId, candidateRevisionId: y.c.revisionId } });
  const rr = await w.call('reassess', steward.submit, re); const rrp = rr.status === 'received' ? await w.publish(rr.operationRef) : code(rr);
  line('CONTROL', 'R5 decide X, then reassessment with candidate Y but decision pin of X', 'succeeded then received/stale-revision', `${dx.d} then ${code(rr)}/${rrp}`);
  await w.store.close(); }

// R6 recused steward acts on M2/V1 candidate: assess, review, decide, reassess
{ const w = await world(); const x = await w.submit(1, { kind: 'resolved', modelId: M(1) });
  const rec = F.review({ collection: steward, serial: 1, policy: w.policy, candidate: x.c }, { assessments: [], reviewers: [{ actorId: 'panel' }],
    recusals: [{ actorId: 'steward', conflict: 'Employed by the publisher of Model 1.', scope: 'Model 1.', replacement: { kind: 'pending' } }] });
  const rr = code(await w.call('review', steward.decide, rec));
  const yc = await w.submit(2, { kind: 'resolved', modelId: M(1), modelVersionId: V(1) });
  line('CONTROL', 'R6c recusal recorded on X=M1; steward publishes candidate M1/V1', 'succeeded; denied', `${rr}; ${yc.pub}`);
  const y = await w.submit(3, { kind: 'resolved', modelId: M(2), modelVersionId: V(1) });
  const a = F.assessment({ collection: steward, serial: 3, policy: w.policy, candidate: y.c });
  const ra = code(await w.call('assess', steward.decide, a));
  const rv = code(await w.call('review', steward.decide, F.review({ collection: steward, serial: 3, policy: w.policy, candidate: y.c, assessment: a })));
  const dd = await fullDecide(w, y.c, 3);
  const re = F.reassessment({ collection: steward, serial: 3, decision: dd.set.decision }, { requestedBy: { actorId: 'steward', capabilityId: steward.decide.grant.id, action: 'admission.decide', basis: 'Charter.' } });
  const rq = code(await w.call('reassess', steward.decide, re));
  line('DEFECT?', 'R6 recused steward on Y=M2/V1: publish/assess/review/decide/reassess', 'succeeded/succeeded/succeeded/succeeded/succeeded', `${y.pub}/${ra}/${rv}/${dd.d}/${rq}`);
  line('NOTE', 'R6r export+restore of R6 ledger', 'restored', await restore(w.store)); await w.store.close(); }
