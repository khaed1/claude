// Shared harness. TESSERA = path to a built checkout of candidate 1bf63b5 (npm ci --offline; npm run build).
import path from 'node:path';
import { inspect } from 'node:util';
import { pathToFileURL } from 'node:url';
if (!process.env.TESSERA) throw new Error('usage: node probe.mjs <built-checkout> [memory|pglite]');
export const ROOT = path.resolve(process.env.TESSERA);
export const load = p => import(pathToFileURL(path.join(ROOT, p)).href);
export const F = await load('test/support/admission/fixtures.mjs');
const { createAdmissionOperations } = await load('dist/persistence/admission-operations.js');
const { createAuthorizer } = await load('dist/persistence/authz.js');
const { createArchiveService, restoreArchive } = await load('dist/persistence/export.js');
const { createMemoryStore } = await load('dist/persistence/memory-store.js');
const { openPostgresStore } = await load('dist/persistence/postgres/index.js');
const { openPglite } = await load('test/support/persistence/pglite.mjs');
const { canonicalDigest } = await load('dist/persistence/jcs.js');
const { canonicalIntakeRequest, intakeRequestDigest } = await load('dist/intake/identity.js');
const { projectIntake } = await load('dist/intake/projection.js');
const { createIntakePublication } = await load('dist/intake/publication.js');
const { claimIntake } = await load('dist/persistence/intake-state.js');
const { createOperations } = await load('dist/persistence/operations.js');
export const { searchAdmission } = await load('dist/admission/views.js');
export { canonicalDigest, createAuthorizer, createOperations };

export const openStore = async kind => kind === 'pglite'
  ? openPostgresStore({ client: await openPglite(), ownsClient: true }) : createMemoryStore();

/** A surface whose non-curator submissions are published at once by the collection's curator. */
export async function world(kind = 'memory', clock = () => F.AT) {
  const store = await openStore(kind);
  const { core, other, authorizer } = F.collections();
  const options = { store, authorizer, clock };
  const raw = createAdmissionOperations(options);
  const api = F.curatorPublishes(raw, options, core.decide, other.decide);
  let n = 0;
  const call = (method, handle, record, extra = {}) =>
    api[method](handle.actor, handle.grant, { operationRef: `probe-${++n}`, record, ...extra });
  const seq = async () => (await store.read(r => r.counts())).revisions;
  return { store, core, other, raw, api, call, seq, authorizer };
}
export const code = r => r.status === 'succeeded' ? 'succeeded' : r.error?.code ?? r.status;
export async function must(p) { const r = await p; if (r.status !== 'succeeded') throw new Error('setup failed: ' + JSON.stringify(r)); return r; }
export const attempt = async fn => { try { await fn(); return 'ok'; } catch (e) { return `throws ${e.code ?? e.name}`; } };

/** A normal one-manifest (schemaVersion '1') intake, published by the real publication path. */
export async function publishSingle(store, operationRef = 'single') {
  const actor = { id: 'inspector' };
  const grant = { id: 'inspect', actorId: actor.id, recordTypes: '*', actions: ['intake.run', 'intake.release'] };
  const authorizer = createAuthorizer([grant]);
  const request = { path: 'inputs', scannerVersion: 'scanner-1', policyDigest: canonicalDigest('policy') };
  const files = [1, 2, 3].map(i => ({ path: `f${i}.bin`, size: i, sha256: canonicalDigest('s' + i), findings: [], incomplete: false }));
  const projection = projectIntake({ ...request, operationRef, timestamp: F.AT, outcome: 'observed', files });
  const [, first, disposition] = projection.publicRecords;
  const requestDigest = intakeRequestDigest(canonicalIntakeRequest('intake.run', { actorId: actor.id, capabilityId: grant.id }, request));
  const owner = 'worker';
  const lease = await store.transact(async tx => {
    await claimIntake(tx, { operationRef, requestDigest, at: F.AT });
    return claimIntake.lease.acquire(tx, { operationRef, requestDigest, at: F.AT, owner });
  });
  await must(createIntakePublication({ store, authorizer, clock: () => F.AT })
    .publish(actor, grant, { ...request, operationRef, projection, owner, fence: lease.lease.fence }));
  return { disposition, parts: [first], intake: { intakeId: disposition.intakeId, intakeRevisionId: disposition.revisionId }, facts: { findings: [] } };
}

export async function restoredCopy(store) {
  const actor = { id: 'exporter' };
  const grant = { id: 'export', actorId: actor.id, recordTypes: '*', actions: ['archive.export'] };
  const out = await createArchiveService({ store, authorizer: createAuthorizer([grant]), clock: () => F.AT }).exportArchive(actor, grant);
  const copy = createMemoryStore();
  await restoreArchive(copy, out.archive);
  return copy;
}

export const exportRestore = async store => {
  try { await restoredCopy(store); return 'restored'; } catch (e) { return `throws ${e.code ?? e.name}`; }
};
export const show = value => inspect(value, { depth: 9, breakLength: Infinity, compact: true, maxStringLength: null });
const rows = [];
export function report(id, kind, expected, observed) {
  const holds = JSON.stringify(expected) === JSON.stringify(observed);
  rows.push({ id, kind, holds }); // kind: control | contract
  console.log(holds ? `${kind} HOLDS: ${id}\n  observed as expected ${show(observed)}`
    : `${kind} VIOLATED: ${id}\n  expected ${show(expected)}\n  observed ${show(observed)}`);
}
/** Exit 1 when a control fails (the probe itself is invalid). Contract failures are printed, not hidden. */
export function finish() {
  const bad = rows.filter(r => r.kind === 'control' && !r.holds);
  const n = (kind, holds) => rows.filter(r => r.kind === kind && r.holds === holds).length;
  console.log(`SUMMARY controls: ${n('control', true)} hold, ${n('control', false)} fail; contract checks: ${n('contract', true)} hold, ${n('contract', false)} violated`);
  process.exit(bad.length ? 1 : 0);
}
