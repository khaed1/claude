// policy-date probe (Job 6.2, contract-rulings-e2). usage: node probe.mjs <built checkout of 1bf63b5> [memory|pglite]
// Exit 0 when every control holds; contract breaches print as VIOLATED and in SUMMARY. Exit 1 if a control fails.
process.env.TESSERA = process.argv[2] ?? process.env.TESSERA;
const backend = process.argv[3] ?? 'memory';
const L = await import('./lib.mjs');
const { F, world, code, must, attempt, publishSingle, restoredCopy, searchAdmission, report, show, finish, load } = L;
const { getArchiveRecord } = await load('dist/admission/views.js');
const { validateAdmissionRecord } = await load('dist/contracts/canonical/admission.js').catch(() => ({}));
console.log('node', process.version, 'backend', backend);

async function setup() {
  const w = await world(backend);
  w.registry = F.decisionSet('registry', { collection: w.core, serial: 1 });
  await must(w.call('publishPolicy', w.core.decide, w.registry.policy));
  await must(w.call('submit', w.core.submit, w.registry.candidate));
  await must(w.call('decide', w.core.decide, w.registry.decision));
  const run = await publishSingle(w.store, 'setup-intake');
  const part = run.parts[0];
  w.scope = { kind: 'entries', description: 'All files.', manifests: [{ manifestId: part.manifestId, manifestRevisionId: part.revisionId, entryKeys: part.components.map(c => c.entryKey) }] };
  return w;
}
async function surface(w) {
  const id = w.registry.archives[0].archiveRecordId;
  const out = {
    search: await attempt(() => searchAdmission(w.store)),
    getArchiveRecord: await attempt(() => getArchiveRecord(w.store, id)),
    coreDecide: code(await w.call('decide', w.core.decide, F.decisionSet('registry', { collection: w.core, serial: 6,
      policy: w.registry.policy, candidate: w.registry.candidate, prior: w.registry.decision }).decision)),
    coreDetermine: code(await w.call('determine', w.core.determine, F.determination({ collection: w.core, serial: 7, result: 'denied', scope: w.scope }))),
    coreSubmit: code(await w.call('submit', w.core.submit, F.candidate({ collection: w.core, serial: 9100, withoutIntake: true }))),
  };
  out.corePolicy = code(await w.call('publishPolicy', w.core.decide, F.policy({ collection: w.core, serial: 9000 })));
  return out;
}
const H = { search: 'ok', getArchiveRecord: 'ok', coreDecide: 'succeeded', coreDetermine: 'succeeded', coreSubmit: 'succeeded', corePolicy: 'succeeded' };

// Scope control: the "other" curator's grant does not reach Tessera Core.
{
  const w = await setup();
  report('S. other-collection admission.decide cannot publish a Core policy', 'control', 'denied',
    code(await w.call('publishPolicy', w.other.decide, F.policy({ collection: w.core, serial: 50 }))));
  await w.store.close();
}

const cases = [
  ['control ordinary scheduled date', '2027-01-15T00:00:00Z', true],
  ['control non-canonical but parseable (lowercase t/z)', '2027-01-15t00:00:00z', true],
  ['leap second Z', '2026-12-31T23:59:60Z', false],
  ['leap second with offset', '2026-12-31T23:59:60+00:00', false],
];
for (const [label, effectiveFrom, isControl] of cases) {
  const w = await setup();
  const p = F.policy({ collection: w.other, serial: 3 }, { effectiveFrom });
  const schema = validateAdmissionRecord ? await attempt(() => validateAdmissionRecord(p)) : 'n/a';
  const before = await w.seq();
  const wrote = code(await w.call('publishPolicy', w.other.decide, p));
  const appended = await w.seq() - before;
  const s = await surface(w);
  const base = { dateParse: Number.isFinite(Date.parse(effectiveFrom)) ? 'finite' : 'NaN', wrote, appended };
  if (isControl) { report(`C.${label} (${effectiveFrom})`, 'control', { dateParse: 'finite', wrote: 'succeeded', appended: 1, ...H }, { ...base, ...s }); await w.store.close(); continue; }
  report(`V.${label} (${effectiveFrom}): write refused, or Core stays readable/writable`, 'contract', 'refused or healthy',
    wrote !== 'succeeded' || JSON.stringify(s) === JSON.stringify(H) ? 'refused or healthy' : { ...base, ...s });
  // Recovery attempts through the API.
  const fix = code(await w.call('publishPolicy', w.other.decide, { ...F.policy({ collection: w.other, serial: 3 }), revisionId: F.rev(888001),
    previousRevisionId: p.revisionId, revisionReason: 'Correct the effective time.' }));
  const otherNew = code(await w.call('publishPolicy', w.other.decide, F.policy({ collection: w.other, serial: 5 })));
  // Unaffected paths: raw store reads, intake publication, export.
  const rawRead = await attempt(() => w.store.read(r => r.counts()));
  const intake = await attempt(() => publishSingle(w.store, 'after-wedge'));
  let copy, exportImport;
  try { copy = await restoredCopy(w.store); exportImport = 'restored into empty memory store'; } catch (e) { exportImport = `throws ${e.code ?? e.name}`; }
  const copySearch = copy ? await attempt(() => searchAdmission(copy)) : 'n/a';
  const copyRows = copy ? (await copy.read(r => r.counts())).revisions : 'n/a';
  const copyHasRow = copy ? await attempt(async () => { const n = await copy.read(r => r.counts()); if (!(n.revisions > 0)) throw new Error('empty'); }) : 'n/a';
  console.log(show({ detail: label, schemaValidator: schema, ...base, ...s,
    recovery: { correctionRevision: fix, newPolicyOtherCollection: otherNew }, unaffected: { rawStoreRead: rawRead, intakePublish: intake },
    exportImport, restoredCopy: { search: copySearch, revisions: copyRows, readable: copyHasRow } }));
  await w.store.close();
}
finish();
