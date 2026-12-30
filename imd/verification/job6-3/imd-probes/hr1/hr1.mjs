// HR-1 independent reconstruction, not the missing b13 original.
// Run from a built candidate root: node /path/to/probe.mjs memory|pglite
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve('.');
const imp = p => import(pathToFileURL(resolve(root, p)).href);
const F = await imp('test/support/admission/fixtures.mjs');
const { createAdmissionOperations } = await imp('dist/persistence/admission-operations.js');
const { createAuthorizer } = await imp('dist/persistence/authz.js');
const { createArchiveService } = await imp('dist/persistence/export.js');
const { createIntakeRelease } = await imp('dist/intake/release.js');
const { intakeClaim } = await imp('dist/persistence/intake-state.js');
const mode = process.argv[2] ?? 'memory';
assert.ok(['memory', 'pglite'].includes(mode));
const open = mode === 'memory' ? F.openMemory : F.openPgliteStore;
const SECRET = 'Kestrel-SealedGrant-724913'; // synthetic, never a real credential
const backupActor = { id: 'backup-operator' };
const backupGrant = { id: 'backup-grant', actorId: backupActor.id, recordTypes: '*',
  actions: ['archive.export', 'archive.import'] };
const backupAuth = createAuthorizer([backupGrant]);
let passed = 0;
function report(name, observed, expected) {
  assert.deepEqual(observed, expected, name);
  passed++;
  console.log(JSON.stringify({ mode, case: name, expected, observed, pass: true }));
}
const code = r => r.status === 'succeeded' ? 'succeeded' : r.error?.code ?? r.status;
const counts = store => store.read(r => r.counts());
const delta = (a, b) => Object.fromEntries(['revisions', 'operations', 'events'].map(k => [k, b[k] - a[k]]));
const ZERO = { revisions: 0, operations: 0, events: 0 };
async function world() {
  const hooks = [];
  const store = await open({ after: hook => hooks.push(hook) });
  const config = F.collections();
  const coreGrant = { ...config.core.decide.grant, id: SECRET };
  const otherGrant = { ...config.other.decide.grant, id: SECRET + '-other' };
  const normalizedGrant = { ...config.core.decide.grant, id: 'KESTREL.SEALEDGRANT.724913' };
  const nearGrant = { ...config.core.decide.grant, id: 'Kestrel-SealedGrant-724914' };
  const wordGrant = { ...config.core.decide.grant, id: 'grant-os' };
  const withinWordGrant = { ...config.core.decide.grant, id: 'grant-those' };
  const grants = [coreGrant, otherGrant, normalizedGrant, nearGrant, wordGrant, withinWordGrant];
  let now = F.AT;
  const clock = () => now;
  const authorizer = createAuthorizer([...config.grants, ...grants], config.admission);
  const options = { store, authorizer, clock };
  const raw = createAdmissionOperations(options);
  const ops = F.curatorPublishes(raw, options, config.core.decide, config.other.decide);
  const archive = () => createArchiveService({ store, authorizer: backupAuth, clock });
  const exportArchive = async () => {
    const r = await archive().exportArchive(backupActor, backupGrant);
    assert.equal(r.status, 'succeeded'); return r.archive;
  };
  const call = (method, grant, record, operationRef) =>
    ops[method]({ id: grant.actorId }, grant, { record, operationRef });
  return { store, config, coreGrant, otherGrant, normalizedGrant, nearGrant, wordGrant, withinWordGrant, ops, call, exportArchive,
    clock, setClock: value => { now = value; },
    close: async () => { for (const h of hooks.reverse()) await h(); } };
}
async function checkedCall(w, name, method, grant, record, expectedCode, expectedDelta) {
  const before = await counts(w.store), beforeExport = await w.exportArchive();
  const r = await w.call(method, grant, record, name);
  const after = await counts(w.store), afterExport = await w.exportArchive();
  const status = await w.ops.status(name);
  const claim = await w.store.read(reader => intakeClaim(reader, name));
  const observed = { code: code(r), delta: delta(before, after),
    archiveUnchanged: JSON.stringify(beforeExport) === JSON.stringify(afterExport),
    status: status.status, receipt: Boolean(r.receipt), claim: claim !== null,
    replyContainsSeal: JSON.stringify(r).includes(SECRET),
    exportContainsSeal: JSON.stringify(afterExport).includes(SECRET) };
  const ok = expectedCode === 'succeeded';
  report(name, observed, { code: expectedCode, delta: expectedDelta,
    archiveUnchanged: !ok, status: ok ? 'succeeded' : 'unknown', receipt: ok, claim: ok,
    replyContainsSeal: false, exportContainsSeal: false });
  return r;
}

// Optional negative control on the unmodified prior release, not the candidate.
if (process.argv[3] === 'prior') {
  const w = await world();
  try {
    await F.publishIntake(w.store, { operationRef: 'seal', sealed: SECRET });
    assert.equal(JSON.stringify(await w.exportArchive()).includes(SECRET), false);
    const before = await counts(w.store);
    const r = await w.call('publishPolicy', w.coreGrant,
      F.policy({ collection: w.config.core, serial: 2 }), 'H1-prior-policy-leak');
    report('H1-prior-policy-leak', { code: code(r), delta: delta(before, await counts(w.store)),
      grantInReceipt: r.receipt?.capabilityId === SECRET,
      exportContainsSeal: JSON.stringify(await w.exportArchive()).includes(SECRET) },
      { code: 'succeeded', delta: { revisions: 1, operations: 1, events: 1 },
        grantInReceipt: true, exportContainsSeal: true });
  } finally { await w.close(); }
  console.log(JSON.stringify({ mode, prior: true, passed, failed: 0 }));
  process.exit(0);
}

// Reconstructed original claim + original decision refusal control.
{
  const w = await world();
  try {
    const { core, other } = w.config;
    const set = F.decisionSet('registry', { collection: core, serial: 1 });
    assert.equal(code(await w.call('publishPolicy', core.decide.grant, set.policy, 'setup-policy')), 'succeeded');
    assert.equal(code(await w.call('submit', core.submit.grant, set.candidate, 'setup-candidate')), 'succeeded');
    const run = await F.publishIntake(w.store, { operationRef: 'seal', sealed: SECRET });
    assert.equal((await run.readWithheld()).length, 1);
    assert.equal(JSON.stringify(await w.exportArchive()).includes(SECRET), false);
    const p = F.policy({ collection: core, serial: 2 });
    await checkedCall(w, 'R1-policy-exact-grant', 'publishPolicy', w.coreGrant, p, 'invalid-record', ZERO);
    const d = structuredClone(set.decision); d.authority.capabilityId = w.coreGrant.id;
    await checkedCall(w, 'R2-decision-same-grant', 'decide', w.coreGrant, d, 'invalid-record', ZERO);
    await checkedCall(w, 'B1-normalized-grant', 'publishPolicy', w.normalizedGrant, p, 'invalid-record', ZERO);
    await checkedCall(w, 'B2-other-collection-matching-grant', 'publishPolicy', w.otherGrant,
      F.policy({ collection: other, serial: 3 }), 'invalid-record', ZERO);
    await checkedCall(w, 'C1-other-collection-clean-grant', 'publishPolicy', other.decide.grant,
      F.policy({ collection: other, serial: 3 }), 'succeeded', { revisions: 1, operations: 1, events: 1 });
    await checkedCall(w, 'C2-decision-clean-grant', 'decide', core.decide.grant, set.decision,
      'succeeded', { revisions: 2, operations: 1, events: 2 });
    await checkedCall(w, 'C3-one-digit-different-grant', 'publishPolicy', w.nearGrant, p,
      'succeeded', { revisions: 1, operations: 1, events: 1 });
    const q = F.policy({ collection: core, serial: 4 });
    w.setClock(F.RELEASE_AT);
    await checkedCall(w, 'B3-due-but-unreleased', 'publishPolicy', w.coreGrant, q, 'invalid-record', ZERO);
    const release = createIntakeRelease({ store: w.store, authorizer: run.authorizer, clock: w.clock });
    const releaseResult = await release.release(run.actor, run.grant, { operationRef: 'release' });
    report('C4-explicit-release', { code: code(releaseResult), held: (await run.readWithheld()).length },
      { code: 'succeeded', held: 0 });
    const before = await counts(w.store);
    // Reuse the previously refused ref: rollback must have left no private claim.
    const result = await w.call('publishPolicy', w.coreGrant, q, 'B3-due-but-unreleased');
    report('B4-post-release-same-ref', { code: code(result), delta: delta(before, await counts(w.store)),
      grantInReceipt: result.receipt?.capabilityId === SECRET,
      exportContainsReleasedText: JSON.stringify(await w.exportArchive()).includes(SECRET) },
      { code: 'succeeded', delta: { revisions: 1, operations: 1, events: 1 },
        grantInReceipt: true, exportContainsReleasedText: true });
    const beforeRetry = await counts(w.store);
    const retry = await w.call('publishPolicy', w.coreGrant, q, 'B3-due-but-unreleased');
    report('C5-successful-retry', { code: code(retry), replayed: retry.replayed,
      delta: delta(beforeRetry, await counts(w.store)) },
      { code: 'succeeded', replayed: true, delta: ZERO });
    const archive = await w.exportArchive();
    const hooks = [], restored = await open({ after: h => hooks.push(h) });
    try {
      const service = createArchiveService({ store: restored, authorizer: backupAuth, clock: w.clock });
      const imported = await service.importArchive(backupActor, backupGrant, archive);
      const exported = await service.exportArchive(backupActor, backupGrant);
      report('C6-released-roundtrip', { code: code(imported), countsEqual:
        JSON.stringify(await counts(restored)) === JSON.stringify(await counts(w.store)),
        archiveEqual: JSON.stringify(exported.archive) === JSON.stringify(archive) },
        { code: 'succeeded', countsEqual: true, archiveEqual: true });
    } finally { for (const h of hooks.reverse()) await h(); }
  } finally { await w.close(); }
}

// Independent actor-identity boundary: no receipt ever introduced this actor.
{
  const w = await world();
  try {
    const actor = { id: 'Synthetic-SealedActor-826403' };
    const other = { ...w.config.other, curator: actor.id };
    const grant = { ...other.decide.grant, actorId: actor.id, id: 'clean-actor-grant' };
    const authorizer = createAuthorizer([grant], {
      ...w.config.admission, collections: [{ collectionId: other.collectionId, curators: [actor.id] }] });
    const ops = createAdmissionOperations({ store: w.store, authorizer, clock: w.clock });
    await F.publishIntake(w.store, { operationRef: 'actor-seal', sealed: actor.id });
    const before = await counts(w.store), beforeExport = await w.exportArchive();
    const r = await ops.publishPolicy(actor, grant, { operationRef: 'B5-actor', record: F.policy({ collection: other, serial: 5 }) });
    report('B5-actor', { code: code(r), delta: delta(before, await counts(w.store)),
      archiveUnchanged: JSON.stringify(beforeExport) === JSON.stringify(await w.exportArchive()),
      replyContainsActor: JSON.stringify(r).includes(actor.id),
      exportContainsActor: JSON.stringify(await w.exportArchive()).includes(actor.id) },
      { code: 'invalid-record', delta: ZERO, archiveUnchanged: true, replyContainsActor: false, exportContainsActor: false });
  } finally { await w.close(); }
}

// F11/F12 accepted short-seal overmatch, and the adjacent word-boundary control.
{
  const w = await world();
  try {
    await F.publishIntake(w.store, { operationRef: 'short-seal', sealed: 'os' });
    const p = F.policy({ collection: w.config.core, serial: 6 });
    await checkedCall(w, 'B6-short-seal-whole-word', 'publishPolicy', w.wordGrant, p, 'invalid-record', ZERO);
    await checkedCall(w, 'C7-short-seal-inside-word', 'publishPolicy', w.withinWordGrant, p,
      'succeeded', { revisions: 1, operations: 1, events: 1 });
  } finally { await w.close(); }
}
console.log(JSON.stringify({ mode, passed, failed: 0 }));
