// Harness. argv[2] = built checkout of 1bf63b5; argv[3] = memory (default) or pglite. Synthetic data only.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
if (!process.argv[2]) { console.error('usage: node probe.mjs CHECKOUT [memory|pglite]'); process.exit(2); }
export const ROOT = path.resolve(process.argv[2]);
export const KIND = process.argv[3] ?? 'memory';
const load = p => import(pathToFileURL(path.join(ROOT, p)).href);
export const F = await load('test/support/admission/fixtures.mjs');
export const P = await load('dist/persistence/index.js');
export const { validateAdmissionRecord } = await load('dist/contracts/canonical/admission.js');
const { openPglite } = await load('test/support/persistence/pglite.mjs');
export const code = r => r.status === 'succeeded' ? 'succeeded' : r.error?.code ?? r.status;
export const must = async p => { const r = await p; if (r.status !== 'succeeded') throw Error('setup: ' + JSON.stringify(r)); return r; };

/** Admit through the public surface; the record made is current. */
export async function admitted(outcome) {
  const store = KIND === 'pglite' ? await P.openPostgresStore({ client: await openPglite(), ownsClient: true }) : P.createMemoryStore();
  const { core, other, authorizer } = F.collections();
  const options = { store, authorizer, clock: () => F.AT };
  const raw = P.createAdmissionOperations(options);
  const api = F.curatorPublishes(raw, options, core.decide, other.decide);
  let n = 0;
  const call = (m, h, record) => api[m](h.actor, h.grant, { operationRef: `av-${++n}`, record });
  const run = outcome === 'registry' ? undefined : await F.publishIntake(store);
  const set = F.decisionSet(outcome, { collection: core, run, serial: 1 });
  await must(call('publishPolicy', core.decide, set.policy));
  await must(call('submit', core.submit, set.candidate));
  if (set.determination) await must(call('determine', core.determine, set.determination));
  await must(call('decide', core.decide, set.decision));
  const base = { collection: core, run, serial: 1, policy: set.policy, candidate: set.candidate };
  const w = { store, core, raw, call, run, set, base, id: set.archives[0].archiveRecordId };
  w.view = (o = { asOf: F.AT }, id = w.id) => raw.getArchiveRecord(id, o);
  w.determine = async (serial, result, o = {}) => {
    const d = F.determination({ ...base, serial, result, ...o }); await must(call('determine', core.determine, d)); return d;
  };
  /** One entry of the package, counted from the start (0) or the end (-1). */
  w.entry = at => { const part = run.parts.at(at); return { kind: 'entries', description: 'One file.', manifests: [{ manifestId: part.manifestId,
    manifestRevisionId: part.revisionId, entryKeys: [part.components.at(at).entryKey] }] }; };
  w.reassess = async (serial, trigger, d, more = {}) => {
    const r = F.reassessment({ ...base, serial, decision: more.decision ?? set.decision }, { trigger,
      ...(d ? { access: { determinationId: d.determinationId, determinationRevisionId: d.revisionId } } : {}), ...(more.reason ? { reason: more.reason } : {}) });
    return { r, code: code(await call('reassess', core.submit, r)) };
  };
  w.byRevision = async id => (await store.read(r => P.discover(r, { kind: 'revision', id }))).items[0];
  return w;
}
export async function exported(store) {
  const grant = { id: 'export', actorId: 'exporter', recordTypes: '*', actions: ['archive.export', 'archive.import'] };
  const make = s => P.createArchiveService({ store: s, authorizer: P.createAuthorizer([grant]), clock: () => F.AT });
  const { archive } = await must(make(store).exportArchive({ id: 'exporter' }, grant));
  const copy = P.createMemoryStore();
  await must(make(copy).importArchive({ id: 'exporter' }, grant, archive));
  return { archive, copy };
}
/** Run the candidate's inspect CLI on an exported archive directory. */
export async function inspect(archive, ...query) {
  const dir = mkdtempSync(path.join(tmpdir(), 'av-'));
  try {
    await P.writeArchiveDir(dir, archive);
    const r = spawnSync(process.execPath, [path.join(ROOT, 'dist/cli/inspect.js'), '--archive', dir, ...query], { encoding: 'utf8' });
    return { exit: r.status, out: r.stdout };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const rows = [];
/** control: must hold. claim: contract/doc expectation differs from the behaviour pinned here. Any unpinned result fails the run. */
export function control(id, expected, observed) { put('control', id, expected, observed, expected); }
export function claim(id, expected, pinned, observed) { put('claim', id, expected, observed, pinned); }
function put(kind, id, expected, observed, pinned) {
  const s = JSON.stringify, q = x => s(x).replaceAll('"', "'"), ok = s(observed) === s(pinned); // single quotes: display only
  rows.push({ kind, ok });
  console.log(`${kind} ${ok ? (kind === 'control' ? 'HOLDS' : 'REPRODUCED') : 'FAILED'} ${id}: ${s(expected) === s(observed) ? '' : `want ${q(expected)}, `}got ${q(observed)}`);
}
export function finish() {
  const n = (k, ok) => rows.filter(r => r.kind === k && r.ok === ok).length;
  console.log(`SUMMARY controls ${n('control', true)} hold, ${n('control', false)} fail; claims ${n('claim', true)} reproduced, ${n('claim', false)} not`);
  process.exit(rows.every(r => r.ok) ? 0 : 1);
}
