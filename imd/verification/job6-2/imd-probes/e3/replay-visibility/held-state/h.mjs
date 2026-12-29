// Shared helper. CAND = built checkout of candidate 1bf63b5 (default: cwd).
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import assert from 'node:assert/strict';
export const CAND = path.resolve(process.argv[2] ?? process.env.CAND ?? '.');
const at = p => import(pathToFileURL(path.join(CAND, p)).href);
export const F = await at('test/support/admission/fixtures.mjs');
export const { createAdmissionOperations } = await at('dist/persistence/admission-operations.js');
export const { createAuthorizer } = await at('dist/persistence/authz.js');
export const { createMemoryStore } = await at('dist/persistence/memory-store.js');
export const { createArchiveService } = await at('dist/persistence/export.js');
export const { restoreArchive } = await at('dist/persistence/export.js');
export const { claimIntake } = await at('dist/persistence/intake-state.js');
export const { createIntakeRelease } = await at('dist/intake/release.js');
export const { openPostgresStore } = await at('dist/persistence/postgres/index.js');
const { openPglite } = await at('test/support/persistence/pglite.mjs');
const { dump } = await at('test/support/persistence/conformance.mjs');
export { assert };
export const SEALED = 'Hidden loader calls evil.example payload 9f8e7d6c5b4a';
export async function openStore(kind) {
 return kind === 'memory' ? createMemoryStore() : openPostgresStore({ client: await openPglite(), ownsClient: true });
}
export function handle(col, action, actorId, id, extra = {}) {
 return { actor: { id: actorId }, grant: { id, actorId, actions: [action], recordTypes: '*', collectionId: col.collectionId, ...extra } };
}
export function world(store, { clock = () => F.AT, extra = [], curators = ['curator-2'], limits } = {}) {
 const c = F.collections();
 const admission = { ...c.admission, collections: [{ collectionId: c.other.collectionId, curators }] };
 const authorizer = createAuthorizer([...c.grants, ...extra.map(h => h.grant)], admission);
 const ops = createAdmissionOperations({ store, authorizer, clock, limits });
 const raw = (m, h, record, operationRef, more = {}) => ops[m](h.actor, h.grant, { operationRef, record, ...more });
 const cur = (m, h, col, operationRef) => ops[m](h.actor, h.grant, { operationRef, collectionId: col.collectionId });
 const list = async (h, col) => (await ops.listHeld(h.actor, h.grant, { collectionId: col.collectionId, limit: 500 })).items;
 return { ...c, authorizer, ops, raw, cur, list };
}
export const ok = async p => { const r = await p; assert.equal(r.status, 'succeeded', JSON.stringify(r)); return r; };
export const code = r => r.error ? `${r.status}/${r.error.code}` : r.status + (r.replayed ? '(replayed)' : '');
/** The whole reply with only the caller's own reference masked. Key order and frozenness count. */
export const reply = (r, ref) => JSON.stringify([JSON.parse(JSON.stringify(r), (k, v) => v === ref ? '<ref>' : v), Object.isFrozen(r), Reflect.ownKeys(r)]);
export async function views(store, w) {
 const g = { id: 'x-export', actorId: 'x', recordTypes: '*', actions: ['archive.export'] };
 const e = await ok(createArchiveService({ store, authorizer: createAuthorizer([g]), clock: () => F.AT }).exportArchive({ id: 'x' }, g));
 return { ledger: await store.read(dump), search: await w.ops.search({ limit: 100, asOf: F.AT }), // asOf pinned: its default is the wall clock
  record: w.archiveId ? await w.ops.getArchiveRecord(w.archiveId, { asOf: F.AT }) : null, archive: JSON.stringify(e.archive), raw: e.archive };
}
export const by = h => ({ actorId: h.actor.id, capabilityId: h.grant.id, action: h.grant.actions[0], basis: 'Collection charter section 2.' });
export const cand = (serial, col, h, text = 'Release history and any available files.') =>
 F.candidate({ serial, collection: col, withoutIntake: true }, { proposedScope: text, submittedBy: by(h), subject: { kind: 'unresolved', description: 'Checkpoint ' + serial } });
export function withdrawal(c, policy, serial, col, h, rationale = 'No further interest.') {
 const d = F.decisionSet('withdrawn', { serial, policy, candidate: c, collection: col }).decision;
 return { ...d, authority: by(h), rationale };
}
let n = 0;
export const check = (name, value) => { n++; console.log(`${value ? 'ok  ' : 'FAIL'} ${name}`); if (!value) process.exitCode = 1; };
export const done = () => console.log(`${n} assertions; exit ${process.exitCode ?? 0}`);
