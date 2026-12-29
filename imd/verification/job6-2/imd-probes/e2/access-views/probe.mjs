// Access, scope and freshness in the public admission views (CC-7/C6, CC-10/D5, CC-11/C7).
import { F, P, admitted, claim, code, control, exported, finish, inspect, must, validateAdmissionRecord } from './lib.mjs';
const entries = v => v.accessRestrictions.map(r => [r.result, r.entries.length]);
const access = v => ({ latest: v.latestAccess?.result, restrictions: entries(v), current: v.current });

// A. CC-7. A current record, a later D-08 result, then a reassessment that pins it.
{ // A1 exact Core scope
  const w = await admitted('core'), row = JSON.stringify(await w.byRevision(w.set.archives[0].revisionId));
  control('A0 before any change', { latest: 'allowed', restrictions: [], current: true }, access(await w.view()));
  const d = await w.determine(31, 'restricted', { previous: w.set.determination });
  control('A1 whole-scope restriction shown', { latest: 'restricted', restrictions: [['restricted', 13]], current: true }, access(await w.view()));
  control('A1 access-change pinning it', 'succeeded', (await w.reassess(32, 'access-change', d)).code);
  control('A1 access-change pinning the superseded allowance', 'stale-revision', (await w.reassess(33, 'access-change', w.set.determination)).code);
  control('A1 archive record row unchanged by the restriction', true, row === JSON.stringify(await w.byRevision(w.set.archives[0].revisionId)));
  await w.store.close();
}
{ // A2 one covered file, then the route that remains open
  const w = await admitted('core'), d = await w.determine(31, 'restricted', { scope: w.entry(-1) });
  control('A2 one-file restriction shown with its entry', { latest: 'restricted', restrictions: [['restricted', 1]], current: true }, access(await w.view()));
  claim('A2 access-change pinning the determination that changed access', 'succeeded', 'invalid-record', (await w.reassess(32, 'access-change', d)).code);
  claim('A2 rights-change pinning it', 'succeeded', 'invalid-record', (await w.reassess(33, 'rights-change', d)).code);
  claim('A2 access-change pinning the old allowance (no longer the current access)', 'refused', 'succeeded', (await w.reassess(34, 'access-change', w.set.determination)).code);
  const open = await w.reassess(35, 'rights-change', undefined, { reason: `Restriction ${d.revisionId} covers one file.` });
  control('A2 rights-change naming the revision in prose', 'succeeded', open.code);
  // Complete §37.3 for the rest of the package: new allowance, new linked partial decision.
  const next = F.decisionSet('partial', { ...w.base, serial: 40, prior: w.set.decision });
  await must(w.call('determine', w.core.determine, next.determination));
  const decision = structuredClone(next.decision);
  decision.prior.reassessment = { reassessmentId: open.r.reassessmentId, reassessmentRevisionId: open.r.revisionId };
  control('A2 linked partial decision excluding the restricted file', 'succeeded', code(await w.call('decide', w.core.decide, decision)));
  const old = await w.view(), now = await w.view(undefined, next.archives[0].archiveRecordId);
  control('A2 old record stays, new one is current and allowed', [['restricted', false, 'core'], ['allowed', true, 'partial']],
    [old, now].map(v => [v.latestAccess.result, v.current, v.decision.outcome]));
  await w.store.close();
}
{ // A3 a partial record (12 of 13 files) under a package-wide restriction
  const w = await admitted('partial');
  await w.determine(30, 'denied', { scope: w.entry(-1) });
  control('A3 restriction of the excluded file only', { latest: 'allowed', restrictions: [], current: true }, access(await w.view()));
  const d = await w.determine(31, 'restricted');
  control('A3 package-wide restriction shown', { latest: 'restricted', restrictions: [['restricted', 12]], current: true }, access(await w.view()));
  claim('A3 access-change pinning the package-wide restriction', 'succeeded', 'invalid-record', (await w.reassess(32, 'access-change', d)).code);
  await w.store.close();
}
{ // A4 the same pin when the prior decision has no Core scope
  const w = await admitted('core'), d = await w.determine(31, 'restricted', { scope: w.entry(0) });
  const def = F.decisionSet('deferred', { ...w.base, serial: 2, prior: w.set.decision });
  await must(w.call('decide', w.core.decide, def.decision));
  control('A4 same one-file pin once the case is deferred', 'succeeded', (await w.reassess(32, 'access-change', d, { decision: def.decision })).code);
  await w.store.close();
}
{ // A5 lifting a partial restriction
  const w = await admitted('core'), d = await w.determine(31, 'restricted', { scope: w.entry(0) });
  await w.determine(32, 'allowed', { previous: d });
  control('A5 lifted restriction', { latest: 'allowed', restrictions: [], current: true }, access(await w.view()));
  await w.store.close();
}

// B. CC-10. Current records only: the view, the search item, the canonical record by revision, and the CLI.
for (const outcome of ['core', 'partial', 'registry', 'both']) {
  const w = await admitted(outcome), { archive } = await exported(w.store);
  for (const a of w.set.archives) {
    const id = a.archiveRecordId, core = a.recordType === 'core-archive-record', part = outcome === 'partial';
    const tag = `B ${outcome}/${core ? 'core' : 'registry'}`, eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    const v = await w.view(undefined, id), full = (await w.byRevision(v.revisionId)).record;
    control(`${tag} view status; record at its revisionId`, [true, core ? 'core' : 'registry', outcome, ...core ? [part ? 12 : 13, part ? 'partial' : 'stated-scope', part ? 1 : 0] : [false, 'unavailable', 1]],
      [v.current, v.archiveClass, v.decision.outcome, ...core ? [full.scope.manifests.flatMap(m => m.entryKeys).length, full.coverage.kind, full.coverage.exclusions?.length ?? 0]
        : [full.files.retained, full.files.state, full.scope.limitations.length]]);
    const wanted = core ? ['scope', 'coverage', 'publicDownload', 'doesNotImply'] : ['scope', 'files', 'doesNotImply'];
    claim(`${tag} absent from getArchiveRecord`, [], wanted, wanted.filter(k => !(k in v)));
    const cli = await inspect(archive, '--revision', v.revisionId, '--json'), { items } = await w.raw.search({ recordType: a.recordType, asOf: F.AT });
    const pick = o => [o.revisionId, o.current, o.latestAccess ?? null, o.accessRestrictions ?? [], o.incompleteCoverage ?? [], o.historicalAccessPin ?? null];
    control(`${tag} inspect, search, link, no file claim`, [true, true, true, true], [cli.exit === 0 && eq(JSON.parse(cli.out).items[0].record, full),
      items.length === 1 && eq(pick(v), pick(items[0])), outcome !== 'both' || v.links.items.some(l => l.revisionId === w.set.archives.find(x => x !== a).revisionId),
      core || eq([v.intake, v.latestAccess, v.accessRestrictions], [null, null, []])]);
  }
  await w.store.close();
}

// C. CC-11. asOf at a fixed operation clock.
{
  const w = await admitted('core');
  await w.determine(31, 'restricted', { scope: w.entry(0) });
  // A scheduled policy, effective 2027: the only state asOf is documented to select.
  await must(w.call('publishPolicy', w.core.decide, { ...w.set.policy, revisionId: F.rev(990001), previousRevisionId: w.set.policy.revisionId,
    revisionReason: 'Scheduled.', policyVersion: '2027.1', effectiveFrom: '2027-01-01T00:00:00.000Z' }));
  const times = ['2000-01-01T00:00:00Z', F.AT, '2099-01-01T00:00:00Z'];
  const strip = o => { const { freshness: { asOf, ...f }, ...rest } = o; void asOf; return JSON.stringify([rest, f]); };
  const views = await Promise.all(times.map(asOf => w.view({ asOf }))), pages = await Promise.all(times.map(asOf => w.raw.search({ asOf })));
  control('C1 getArchiveRecord and search at three asOf values echo the label', true, [views, pages].every(l => l.every((v, i) => v.freshness.asOf === times[i])));
  claim('C1 distinct bodies for the three asOf values (get, search)', 'state evaluated at asOf', [1, 1], [views, pages].map(l => new Set(l.map(strip)).size));
  const [early] = views, hit = pages[1].items.find(i => i.recordType === 'core-archive-record');
  control('C1 under a one-file restriction search and get agree', [true, access(views[1])], [JSON.stringify(hit.accessRestrictions) === JSON.stringify(views[1].accessRestrictions), access(hit)]);
  claim('C2 asOf 2000: record created 2026-03-01', { current: false }, { current: true, latest: 'restricted', asOf: times[0], createdAt: F.AT },
    { current: early.current, latest: early.latestAccess.result, asOf: early.freshness.asOf, createdAt: (await w.byRevision(early.revisionId)).record.createdAt });
  const count = (await w.store.read(r => r.counts())).revisions;
  control('C3 indexedThrough is the snapshot ledger length whatever asOf says', [count, count], [early.freshness.indexedThrough, pages[0].freshness.indexedThrough]);
  claim('C4 loose asOf text accepted and echoed', 'invalid-request', '1', await w.view({ asOf: '1' }).then(v => v.freshness.asOf, e => e.code));
  control('C4 unreadable asOf', 'invalid-request', await w.view({ asOf: 'not a time' }).then(() => 'ok', e => e.code));
  const t0 = Date.now(), dflt = Date.parse((await w.view({})).freshness.asOf);
  claim('C5 default asOf comes from the surface clock (fixed at F.AT)', true, false, dflt === Date.parse(F.AT) || dflt < t0);
  // The CLI passes no asOf and says "source-ledger time"; README.md:104 promises the last operation's time.
  const { archive, copy } = await exported(w.store);
  const label = async (a, field, ...query) => {
    const { exit, out } = await inspect(a, ...query), m = new RegExp(`${field} \\((.*) time\\): (.*)`).exec(out);
    const at = Date.parse(JSON.parse(m[2]));
    return [exit, m[1], at === Date.parse(F.AT) ? 'last commit' : at >= t0 ? 'reader wall clock' : 'other'];
  };
  const good = [0, 'source-ledger', 'last commit'], bad = [0, 'source-ledger', 'reader wall clock'], list = ['index.updatedAt', '--type', 'package-manifest'];
  const plain = P.createMemoryStore(); await F.publishIntake(plain);
  control('C6 inspect index.updatedAt, archive without admission rows', good, await label((await exported(plain)).archive, ...list));
  claim('C6 inspect index.updatedAt, archive ending in an admission row', good, bad, await label(archive, ...list));
  claim('C6 inspect --admission freshness.asOf', good, bad, await label(archive, 'freshness.asOf', '--admission'));
  const json = JSON.parse((await inspect(archive, '--archive-record', w.id, '--json')).out);
  claim('C6 inspect --archive-record --json: timeBasis, updatedAt is the last commit', ['source-ledger', true], ['source-ledger', false], [json.timeBasis, json.view.freshness.updatedAt === F.AT]);
  await F.publishIntake(w.store, { operationRef: 'later-intake' });
  control('C6 same ledger with a later intake appended last', good, await label((await exported(w.store)).archive, ...list));
  await plain.close();
  const body = v => { const { freshness, ...rest } = v; void freshness; return JSON.stringify(rest); };
  control('C7 restored store gives the same view body', true, body(views[1]) === body(await P.getArchiveRecord(copy, w.id, { asOf: F.AT })));
  await copy.close(); await w.store.close();
}

// D. Retention, download and the other rights.
{
  const w = await admitted('core'), d = w.set.determination, full = (await w.byRevision(w.set.archives[0].revisionId)).record;
  control('D1 determination answers download only and names what it leaves open', ['public-download', ['redistribution', 'mirroring', 'modification', 'execution']], [d.action, d.notDetermined]);
  claim('D1 retention stated among the open rights (preference)', true, false, validateAdmissionRecord({ ...d, notDetermined: ['retention', ...d.notDetermined] }).valid);
  control('D2 Core record disclaims rights and preservation', [true, true], ['rights', 'preservation'].map(k => full.doesNotImply.includes(k)));
  const r = await w.determine(31, 'denied', { previous: d });
  const v = await w.view();
  control('D3 denied download: admission history kept, no retention statement', [true, 'core', 'denied', true, false],
    [v.current, v.decision.outcome, v.latestAccess.result, v.historicalAccessPin.determinationRevisionId === d.revisionId, /retain|retention/i.test(JSON.stringify([v, r]))]);
  claim('D4 view, record or determination states that independent copies cannot be recalled', true, false, /independent|recall/i.test(JSON.stringify([v, full, r])));
  await w.store.close();
}
finish();
