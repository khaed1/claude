// ADAPTED COPY of imd-probes/contract-coverage/p2-coverage.mjs: C2a decision stripped of the fixture's completeness reference.
// Eligibility, documented assessment, identity, reaffirmation, access-change and freshness obligations.
import { F, world, code, must, report, show, finish, createOperations, createAuthorizer } from './lib.mjs';
const rev = F.rev, id = F.id;
async function base(outcome, opts = {}) {
  const w = await world('memory');
  const run = opts.noRun ? undefined : await F.publishIntake(w.store);
  const set = F.decisionSet(outcome, { collection: w.core, run, serial: 1, ...opts.set });
  await must(w.call('publishPolicy', w.core.decide, set.policy));
  if (!opts.noSubmit) await must(w.call('submit', w.core.submit, set.candidate));
  if (set.determination) await must(w.call('determine', w.core.determine, set.determination));
  return { w, run, set, o: { collection: w.core, run, serial: 1, policy: set.policy, candidate: set.candidate } };
}

// C1. §30.2 / §40: unknown or unmet criteria must not become a positive eligibility.
{
  const { w, o } = await base('core');
  const put = async (serial, outcome, result, considered) => code(await w.call('assess', w.core.decide, F.assessment({ ...o, serial }, {
    evaluation: { kind: 'eligibility', outcome, criteria: [{ clauseKey: 'significance', result, note: 'No source found.' }] },
    uncertainty: ['Significance is not established.'], evidence: [], ...(considered ? { considered } : {}) })));
  report('C1.control eligible-core with met criterion', 'control', 'succeeded', await put(11, 'eligible-core', 'met'));
  report('C1.control pending with unknown criterion', 'control', 'succeeded', await put(12, 'pending', 'unknown'));
  report('C1.eligible-core with every criterion unknown', 'contract', 'invalid-record', await put(13, 'eligible-core', 'unknown'));
  report('C1.eligible-both with every criterion not-met', 'contract', 'invalid-record', await put(14, 'eligible-both', 'not-met'));
  report('C1.eligible-core while considering only historical-registry', 'contract', 'invalid-record', await put(15, 'eligible-core', 'met', ['historical-registry']));
  await w.store.close();
}

// C2. §29(5), §30.2: Core admission without any assessment, or resting only on an 'ineligible' one.
{
  const { w, set } = await base('core');
  // ADAPTED (round 5): the fixture decision now cites a completeness assessment of the intake;
  // drop that record reference so the case is again "no assessment basis at all".
  const bare = { ...set.decision, evidence: set.decision.evidence.filter(e => e.kind !== 'record') };
  const r = code(await w.call('decide', w.core.decide, bare));
  report('C2.Core admission with assessments:[] and reviews:[]', 'contract', 'invalid-record', r);
  await w.store.close();
  const b = await base('core');
  const a = F.assessment({ ...b.o, serial: 21 }, { evaluation: { kind: 'eligibility', outcome: 'ineligible',
    criteria: [{ clauseKey: 'significance', result: 'not-met', note: 'No role in model evolution.' }] }, rationale: 'Fails the baseline.' });
  await must(b.w.call('assess', b.w.core.decide, a));
  const d = { ...b.set.decision, evidence: [], assessments: [{ admissionAssessmentId: a.admissionAssessmentId, admissionAssessmentRevisionId: a.revisionId }] };
  report('C2.Core admission whose only basis is an ineligible assessment, no stated uncertainty', 'contract', 'invalid-record', code(await b.w.call('decide', b.w.core.decide, d)));
  await b.w.store.close();
}

// C3. §30.5: a decision must identify its criteria.
{
  const { w, set } = await base('core');
  const d = structuredClone(set.decision); d.policy.clauseKeys = [];
  report('C3.Core admission naming no criterion (policy.clauseKeys:[])', 'contract', 'invalid-record', code(await w.call('decide', w.core.decide, d)));
  await w.store.close();
}

// C4. §36, §39.3: 'reaffirms' with the opposite disposition.
for (const [relation, replacement, kind] of [['supersedes', 'registry', 'control'], ['reaffirms', 'declined', 'control'], ['reaffirms', 'registry', 'contract']]) {
  const { w, o } = await base('declined', { noRun: true, set: { withoutIntake: true } });
  const first = F.decisionSet('declined', { ...o, serial: 1 });
  await must(w.call('decide', w.core.decide, first.decision));
  const next = F.decisionSet('superseded', { ...o, serial: 2, replacement, prior: first.decision });
  const d = structuredClone(next.decision); d.prior.relation = relation;
  const got = code(await w.call('decide', w.core.decide, d));
  const page = await w.raw.search({ recordType: 'registry-archive-record' });
  report(`C4.prior declined, relation ${relation}, new outcome ${replacement}`, kind,
    kind === 'control' ? { got: 'succeeded', registryRecords: replacement === 'registry' ? 1 : 0 } : { got: 'invalid-record', registryRecords: 0 },
    { got, registryRecords: page.items.length });
  await w.store.close();
}

// C5. §30.5, §31.1(1,7), §32.1: a subject naming a version of a different model.
for (const [label, versionModel, kind] of [['own version', 1, 'control'], ['version of another model', 2, 'contract']]) {
  const w = await world('memory');
  const actor = { id: 'registrar' }, grant = { id: 'reg', actorId: 'registrar', recordTypes: '*', actions: ['records.create'] };
  const ops = createOperations({ store: w.store, authorizer: createAuthorizer([grant]), clock: () => F.AT });
  const { records } = await import('./identity.mjs');
  const made = await ops.write(actor, grant, records(versionModel)).catch(e => ({ status: 'threw', error: { code: String(e) } }));
  if (made.status !== 'succeeded') throw new Error('identity setup: ' + JSON.stringify(made));
  const p = F.policy({ collection: w.core, serial: 1 });
  await must(w.call('publishPolicy', w.core.decide, p));
  const c = F.candidate({ collection: w.core, serial: 1, withoutIntake: true }, { subject: { kind: 'resolved', modelId: id('model', 1), modelVersionId: id('model-version', 9) } });
  const submit = code(await w.call('submit', w.core.submit, c));
  let decide = 'not-run';
  if (submit === 'succeeded') decide = code(await w.call('decide', w.core.decide, F.decisionSet('registry', { collection: w.core, serial: 1, policy: p, candidate: c }).decision));
  report(`C5.Registry record for model 1 with ${label}`, kind, kind === 'control' ? { submit: 'succeeded', decide: 'succeeded' } : { submit: 'invalid-record', decide: 'not-run' }, { submit, decide });
  await w.store.close();
}

// C6. §37.3, §36: after D-08 restricts one admitted file, open an access-change reassessment that cites it.
for (const [label, whole, kind] of [['whole scope restricted', true, 'control'], ['one file restricted', false, 'contract']]) {
  const { w, set, run, o } = await base('core');
  await must(w.call('decide', w.core.decide, set.decision));
  const part = run.parts[0];
  const r = whole ? F.determination({ ...o, serial: 31, previous: set.determination, result: 'restricted' })
    : F.determination({ ...o, serial: 31, result: 'restricted', scope: { kind: 'entries', description: 'One file.',
        manifests: [{ manifestId: part.manifestId, manifestRevisionId: part.revisionId, entryKeys: [part.components[0].entryKey] }] } });
  await must(w.call('determine', w.core.determine, r));
  const view = await w.raw.getArchiveRecord(set.archives[0].archiveRecordId);
  const access = { determinationId: r.determinationId, determinationRevisionId: r.revisionId };
  const got = code(await w.call('reassess', w.core.submit, F.reassessment({ ...o, serial: 32, decision: set.decision }, { trigger: 'access-change', access })));
  const workaround = code(await w.call('reassess', w.core.submit, F.reassessment({ ...o, serial: 33, decision: set.decision }, { trigger: 'rights-change' })));
  report(`C6.access-change reassessment, ${label}`, kind, { currentAccess: 'restricted', got: 'succeeded' }, { currentAccess: view.latestAccess.result, got });
  if (!whole) console.log(show({ detail: 'C6', uncitedRightsChange: workaround }));
  await w.store.close();
}

// C7. §35 GetArchiveRecord freshness: a read labelled 'as of' a time before the record existed.
{
  const { w, set } = await base('registry', { noRun: true });
  await must(w.call('decide', w.core.decide, set.decision));
  const v = await w.raw.getArchiveRecord(set.archives[0].archiveRecordId, { asOf: '2000-01-01T00:00:00Z' });
  report('C7.asOf 2000 must not present a 2026 decision as current then', 'contract', { current: false, asOf: '2000-01-01T00:00:00Z' }, { current: v?.current ?? false, asOf: v?.freshness.asOf });
  await w.store.close();
}

// C8. §29(12), §31.1(7), §40: one candidate identity re-pointed at a different model.
{
  const { w, set, o } = await base('registry', { noRun: true });
  await must(w.call('decide', w.core.decide, set.decision));
  const c2 = F.candidate({ ...o, serial: 1, withoutIntake: true }, { revisionId: rev(777001), previousRevisionId: set.candidate.revisionId,
    revisionReason: 'Different model.', subject: { kind: 'unresolved', description: 'An unrelated speech recogniser from another group.' } });
  const submit = code(await w.call('submit', w.core.submit, c2));
  const d2 = F.decisionSet('registry', { ...o, serial: 2, candidate: c2, prior: set.decision });
  const decide = code(await w.call('decide', w.core.decide, d2.decision));
  const old = await w.raw.getArchiveRecord(set.archives[0].archiveRecordId);
  report('C8.another model admitted through a revised candidate leaves the first record current', 'contract',
    { current: true }, { current: old.current });
  console.log(show({ detail: 'C8', submit, decide, secondModelsRecordListedAsCurrent: old.currentArchiveRecords[0]?.archiveRecordId === d2.archives[0].archiveRecordId }));
  await w.store.close();
}
finish();
