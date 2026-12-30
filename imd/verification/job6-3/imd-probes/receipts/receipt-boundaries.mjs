// Defensive reconstruction. Run against the verified, built candidate only.
// node receipt-boundaries.mjs <checkout> <memory|pglite>
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [root, backend] = process.argv.slice(2);
assert(root && ['memory', 'pglite'].includes(backend), 'usage');
const imp = p => import(pathToFileURL(resolve(root, p)).href);
const F = await imp('test/support/admission/fixtures.mjs');
const { createAdmissionOperations } = await imp('dist/persistence/admission-operations.js');
const { createAuthorizer } = await imp('dist/persistence/authz.js');
const { createArchiveService } = await imp('dist/persistence/export.js');
const { canonicalize } = await imp('dist/persistence/jcs.js');
const { checkRecordTimes, recordTimesWithin, introducedIdentities, publicProse, repeatsSealedText } =
  await imp('dist/persistence/admission-private.js');
const { ADMISSION_SUBJECT_FIELDS } = await imp('dist/contracts/canonical/admission.js');
const { parseAdmissionInstant, compareAdmissionInstants } = await imp('dist/contracts/canonical/admission/instant.js');
const hooks = [];
const open = () => (backend === 'memory' ? F.openMemory : F.openPgliteStore)({ after: h => hooks.push(h) });
let cases = 0;
function check(label, actual, expected) {
  assert.deepEqual(actual, expected, label);
  console.log(`${backend} ${label}: ${JSON.stringify(actual)}`);
  cases++;
}
const status = r => r.status + (r.error ? '/' + r.error.code : '');
const counts = s => s.read(r => r.counts());
const snapshot = s => s.read(async r => ({ counts: await r.counts(),
  rows: (await r.listRevisions(0, 1000)).map(x => [x.revisionId, x.sha256]),
  ops: (await r.listOperations(0, 1000)).map(x => x.operationRef) }));
const delta = (before, after) => Object.fromEntries(Object.keys(before).map(k => [k, after[k] - before[k]]));
const operator = { id: 'backup' };
const backup = { id: 'backup-cap', actorId: operator.id, recordTypes: '*', actions: ['archive.export', 'archive.import'] };
const archives = store => createArchiveService({ store, authorizer: createAuthorizer([backup]), clock: () => F.AT });
async function world(store) {
  const config = F.collections();
  let now = F.AT;
  const options = { store, authorizer: config.authorizer, clock: () => now };
  const ops = F.curatorPublishes(createAdmissionOperations(options), options, config.core.decide, config.other.decide);
  const call = (method, handle, record, operationRef) => ops[method](handle.actor, handle.grant, { record, operationRef });
  async function must(method, handle, record, operationRef) {
    const r = await call(method, handle, record, operationRef);
    assert.equal(r.status, 'succeeded', operationRef + JSON.stringify(r));
    return r;
  }
  return { ...config, store, call, must, setClock: v => { now = v; } };
}
const equal = '2026-03-01T10:00:00.000000000Z';
const late = '2026-03-01T10:00:00.000000001Z';
const earlier = '2026-03-01T09:59:59.999999999Z';
try {
  // Pure predicates: these objects are deliberately not complete canonical records.
  for (const field of ['submittedAt', 'assessedAt', 'reviewedAt', 'determinedAt', 'decidedAt', 'openedAt', 'createdAt']) {
    const values = [earlier, equal, late];
    const live = values.map(value => {
      try { checkRecordTimes([{ [field]: value }], F.AT); return 'accept'; }
      catch (e) { return e.code; }
    });
    const replay = values.map(value => recordTimesWithin({ [field]: value }, F.AT));
    check(`CAL-1 pure ${field} [-1ns,equal,+1ns]`, { live, replay },
      { live: ['accept', 'accept', 'invalid-record'], replay: [true, true, false] });
  }
  let inventory = 0;
  for (const [type, field] of Object.entries(ADMISSION_SUBJECT_FIELDS)) {
    const subject = F.id(type.endsWith('archive-record') ? 'archive-record' : type, 731);
    const revision = F.rev(732), cited = F.id('archive-candidate', 733);
    const r = { recordType: type, [field]: subject, revisionId: revision, citedCandidateId: cited };
    const text = introducedIdentities([r], 'synthetic-actor', 'synthetic-grant');
    assert(repeatsSealedText(text)({ detail: subject }));
    assert(repeatsSealedText(text)({ detail: revision }));
    assert(!repeatsSealedText(text)({ detail: cited }));
    assert(!publicProse(r).includes(cited));
    if (['admission-policy', 'archive-candidate'].includes(type)) {
      const next = introducedIdentities([{ ...r, previousRevisionId: F.rev(734) }], 'synthetic-actor', 'synthetic-grant');
      assert.equal(next.length, 3); // actor, grant, new revision; no existing subject
    }
    inventory++;
  }
  check('HR-2 pure inventory subject/revision included; citations excluded', inventory, 9);

  // Live precision with a complete Core history. No sealed state is inspected.
  const s = await world(await open());
  const run = await F.publishIntake(s.store, { operationRef: 'precision-intake' });
  const set = F.decisionSet('core', { run, serial: 21 });
  const a = F.assessment({ run, serial: 21, policy: set.policy, candidate: set.candidate });
  const r = F.review({ run, serial: 21, policy: set.policy, candidate: set.candidate, assessment: a });
  await s.must('publishPolicy', s.core.decide, set.policy, 'precision-policy');
  await s.must('submit', s.core.submit, set.candidate, 'precision-submit');
  async function boundary(method, handle, record, field, added) {
    const before = await snapshot(s.store);
    const no = await s.call(method, handle, { ...record, [field]: late }, `precision-${method}-late`);
    const afterNo = await snapshot(s.store);
    check(`CAL-1 live ${field} +1ns`,
      [status(no), canonicalize(before) === canonicalize(afterNo)], ['invalid/invalid-record', true]);
    const yes = await s.must(method, handle, { ...record, [field]: equal }, `precision-${method}-equal`);
    check(`CAL-1 live ${field} equal`, [status(yes), yes.receipt.committedAt,
      (await counts(s.store)).revisions - before.counts.revisions], ['succeeded', F.AT, added]);
    return yes;
  }
  await boundary('determine', s.core.determine, set.determination, 'determinedAt', 1);
  await boundary('assess', s.core.decide, a, 'assessedAt', 1);
  await boundary('review', s.core.decide, r, 'reviewedAt', 1);
  const decision = await boundary('decide', s.core.decide, set.decision, 'decidedAt', 2);
  const publicClock = await s.store.read(async reader => {
    const rows = await Promise.all(decision.receipt.revisions.map(pin => reader.revision(pin.revisionId)));
    const events = (await reader.listEvents(0, 1000)).filter(e => e.operationRef === decision.operationRef);
    return [rows.find(x => x.recordType === 'core-archive-record').record.createdAt,
      events.map(e => e.at), decision.receipt.actorId];
  });
  check('CAL-1 generated archive/event/receipt clock', publicClock, [F.AT, [F.AT, F.AT], 'steward']);
  // Positive-only, untouched export/import. No adverse archive is constructed.
  const ex = await archives(s.store).exportArchive(operator, backup);
  assert.equal(ex.status, 'succeeded', JSON.stringify(ex));
  const copy = await open();
  const restored = await archives(copy).importArchive(operator, backup, ex.archive);
  check('CAL-1 full unmodified nanosecond-equality history import',
    [status(restored), canonicalize(await snapshot(copy)) === canonicalize(await snapshot(s.store))], ['succeeded', true]);

  // Exact schedule equality is pure: the live authorization clock is canonical ms.
  const p = F.policy({ collection: s.other, serial: 30 }, { effectiveFrom: late });
  const c = F.candidate({ collection: s.other, serial: 30, withoutIntake: true });
  await s.must('publishPolicy', s.other.decide, p, 'schedule-policy');
  await s.must('submit', s.other.submit, c, 'schedule-candidate');
  const assessment = serial => F.assessment({ collection: s.other, serial, policy: p, candidate: c });
  const before = await snapshot(s.store);
  const notDue = await s.call('assess', s.other.decide, assessment(31), 'schedule-before');
  check('CAL-1 schedule +1ns before due',
    [status(notDue), canonicalize(before) === canonicalize(await snapshot(s.store))], ['conflict/stale-revision', true]);
  check('CAL-1 pure schedule [before,equal]',
    [compareAdmissionInstants(parseAdmissionInstant(late), parseAdmissionInstant(F.AT)),
      compareAdmissionInstants(parseAdmissionInstant(late), parseAdmissionInstant(late))], [1, 0]);
  s.setClock(late);
  const unsupportedClock = await s.call('assess', s.other.decide, assessment(32), 'schedule-at-ns');
  check('CAL-1 noncanonical ns operation clock (setup limit)',
    [status(unsupportedClock), canonicalize(before) === canonicalize(await snapshot(s.store))], ['denied/denied', true]);
  const nextTick = '2026-03-01T10:00:00.001Z';
  s.setClock(nextTick);
  const due = await s.must('assess', s.other.decide, assessment(32), 'schedule-next-tick');
  check('CAL-1 schedule at first supported tick', [status(due), due.receipt.committedAt], ['succeeded', nextTick]);

  // The missing b13 is reconstructed twice: original declined path and Core
  // integration. A separate public intake supplies the candidate in both cases.
  for (const outcome of ['declined', 'core']) {
    const w = await world(await open());
    const seal = F.id('admission-decision', 3109);
    await F.publishIntake(w.store, { operationRef: 'known-synthetic-seal', sealed: seal });
    const clean = await F.publishIntake(w.store, { operationRef: 'public-candidate-intake' });
    const fixture = F.decisionSet(outcome, { run: clean, serial: 3 });
    assert.equal(fixture.decision.decisionId, seal);
    // Fixture subject and revision UUIDs otherwise coincide. Separate them so
    // refusal isolates the newly introduced decision subject, not its revision.
    const matching = { ...fixture.decision, revisionId: F.rev(990700) };
    await w.must('publishPolicy', w.core.decide, fixture.policy, 'hr2-policy');
    await w.must('submit', w.core.submit, fixture.candidate, 'hr2-submit');
    if (outcome === 'core') await w.must('determine', w.core.determine, fixture.determination, 'hr2-access');
    const before = await snapshot(w.store);
    const no = await w.call('decide', w.core.decide, matching, 'hr2-decision');
    const afterNo = await snapshot(w.store);
    const noPublicCommit = await w.store.read(async reader => [
      await reader.operation('hr2-decision'), await reader.revision(matching.revisionId) ]);
    check(`HR-2 live ${outcome} matching decision ID`,
      [status(no), 'receipt' in no, canonicalize(before) === canonicalize(afterNo), noPublicCommit],
      ['invalid/invalid-record', false, true, [null, null]]);
    check(`HR-2 live ${outcome} refused public count delta`, delta(before.counts, afterNo.counts),
      { revisions: 0, subjects: 0, events: 0, operations: 0 });
    // Change only subject ID. Same operation reference and revision demonstrate
    // that the refused request committed neither a receipt nor an idempotency claim.
    const control = { ...matching, decisionId: F.id('admission-decision', 83109) };
    const yes = await w.must('decide', w.core.decide, control, 'hr2-decision');
    const appended = outcome === 'core' ? 2 : 1;
    check(`HR-2 live ${outcome} nonmatching control`, [status(yes), yes.receipt.revisions.length,
      delta(before.counts, (await snapshot(w.store)).counts)],
      ['succeeded', appended, { revisions: appended, subjects: appended, events: appended, operations: 1 }]);
    const exported = await archives(w.store).exportArchive(operator, backup);
    assert.equal(exported.status, 'succeeded', JSON.stringify(exported));
    const text = JSON.stringify(exported.archive);
    check(`HR-2 live ${outcome} export control`, [status(exported), text.includes(seal),
      ['revisions.jsonl', 'operations.jsonl', 'events.jsonl'].every(name => exported.archive.files[name].includes(control.decisionId))],
      ['succeeded', false, true]);
    const target = await open();
    const imported = await archives(target).importArchive(operator, backup, exported.archive);
    check(`HR-2 live ${outcome} unmodified control import`,
      [status(imported), canonicalize(await snapshot(target)) === canonicalize(await snapshot(w.store))], ['succeeded', true]);
  }
  console.log(`SUMMARY ${cases} case groups passed; backend=${backend}`);
} finally {
  for (const hook of hooks.reverse()) await hook();
}
