// held-replies probe (Job 6.2, item visibility-checks-e2/held-replies). Usage: node probe.mjs /abs/built/candidate [timingN]
// Synthetic fixtures from the candidate's test/support only. No network. Exit 0 = all checks ran; 'DEFECT' lines assert a defect is present.
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import assert from 'node:assert/strict';
const CAND = path.resolve(process.argv[2] ?? '.'); const N = Number(process.argv[3] ?? 15);
const at = p => import(pathToFileURL(path.join(CAND, p)).href);
const F = await at('test/support/admission/fixtures.mjs');
const { createAdmissionOperations } = await at('dist/persistence/admission-operations.js');
const { createAuthorizer } = await at('dist/persistence/authz.js');
const { createMemoryStore } = await at('dist/persistence/memory-store.js');
const { openPostgresStore } = await at('dist/persistence/postgres/index.js');
const { openPglite } = await at('test/support/persistence/pglite.mjs');
const SEALED = 'Hidden loader calls evil.example payload 9f8e7d6c5b4a';
let n = 0, bad = 0; const check = (name, v) => { n++; console.log(`${v ? 'ok  ' : 'FAIL'} ${name}`); if (!v) bad++; };
const code = r => r.error ? `${r.status}/${r.error.code}` : r.status;
function world(store) {
  const c = F.collections(); const admission = { ...c.admission, collections: [{ collectionId: c.other.collectionId, curators: ['curator-2'] }] };
  const ops = createAdmissionOperations({ store, authorizer: createAuthorizer(c.grants, admission), clock: () => F.AT });
  const raw = (m, h, record, operationRef) => ops[m](h.actor, h.grant, { operationRef, record });
  const cur = (m, h, col, operationRef) => ops[m](h.actor, h.grant, { operationRef, collectionId: col.collectionId });
  return { ...c, ops, raw, cur };
}
const by = h => ({ actorId: h.actor.id, capabilityId: h.grant.id, action: h.grant.actions[0], basis: 'Collection charter section 2.' });
const cand = (s, col, h, text = 'Release history and any available files.') => F.candidate({ serial: s, collection: col, withoutIntake: true }, { proposedScope: text, submittedBy: by(h), subject: { kind: 'unresolved', description: 'Checkpoint ' + s } });
const withdrawal = (c, policy, s, col, h) => ({ ...F.decisionSet('withdrawn', { serial: s, policy, candidate: c, collection: col }).decision, authority: by(h), rationale: 'No further interest.' });
async function pg() { let q = 0; const real = await openPglite(); const counted = x => ({ query: (s, p) => { q++; return x.query(s, p); } });
  const client = { ...counted(real), transaction: fn => real.transaction(tx => fn(counted(tx))), close: () => real.close() };
  return { store: await openPostgresStore({ client, ownsClient: true }), count: () => q }; }

console.log('== A. HO-1 / N5: reply to another submitter\'s reference by private label (memory store)');
{ const store = createMemoryStore(), w = world(store), O = w.other, K = w.core; const policy = F.policy({ collection: O });
  await F.publishIntake(store, { operationRef: 'intake-p', sealed: SEALED });
  assert.equal((await w.raw('publishPolicy', O.decide, policy, 'policy')).status, 'succeeded');
  const labels = { pendingClean: 'Clean text.', pendingSealed: SEALED, refused: SEALED, rejected: 'Clean text.', withdrawn: 'Clean text.' };
  let s = 10; const refs = {};
  for (const [lab, text] of Object.entries(labels)) { const rec = cand(++s, O, O.submit, text), ref = 'victim-' + lab; refs[lab] = ref;
    check(`victim submit (${lab}) -> received`, (await w.raw('submit', O.submit, rec, ref)).status === 'received');
    if (lab === 'refused') { const p = code(await w.cur('publishHeld', O.decide, O, ref)); check('control: curator publish of sealed text refused (' + p + ')', p.startsWith('invalid')); }
    if (lab === 'rejected') await w.cur('rejectHeld', O.decide, O, ref);
    if (lab === 'withdrawn') await w.raw('withdraw', O.submit, withdrawal(rec, policy, ++s, O, O.submit), 'wd-' + s); }
  const malformed = { ...cand(90, K, K.submit), extra: 1 };
  const rows = {};
  for (const [lab, ref] of [...Object.entries(refs), ['free', 'victim-free']]) {
    const inv = await w.raw('submit', K.submit, malformed, ref);
    rows[lab] = { invalidInput: code(inv), publicStatus: (await w.ops.status(ref)).status }; }
  // valid acknowledgement controls: a valid attacker record on a free ref vs on a held ref
  rows.free.validInput = code(await w.raw('submit', K.submit, cand(91, K, K.submit), 'victim-free2'));
  rows.pendingClean.validInput = code(await w.raw('submit', K.submit, cand(92, K, K.submit), refs.pendingClean));
  console.log(JSON.stringify(rows, null, 1));
  const held = Object.keys(refs).map(k => rows[k].invalidInput);
  check('DEFECT HO-1: malformed input on any occupied reference -> conflict, on a free one -> invalid-record', held.every(x => x === 'conflict/operation-ref-reused') && rows.free.invalidInput === 'invalid/invalid-record');
  check('DEFECT HO-1: valid input on occupied ref -> conflict vs received on free ref', rows.pendingClean.validInput === 'conflict/operation-ref-reused' && rows.free.validInput === 'received');
  check('occupancy only: pending clean, pending sealed, refused, rejected, withdrawn give the same reply (no sealed content / reason / closure state)', new Set(held).size === 1);
  check('public status is unknown for every label and for free', Object.values(rows).every(r => r.publicStatus === 'unknown'));
  // victim's own retries
  const rr = []; s = 10; for (const [lab, text] of Object.entries(labels)) rr.push(code(await w.raw('submit', O.submit, cand(++s, O, O.submit, text), refs[lab])));
  check('control: victim retries answer received in every private state ' + JSON.stringify(rr), rr.every(x => x === 'received'));
}

console.log('\n== B. HO-4: first withdrawal by private label (PGlite: SQL statement count + timing)');
const { store, count } = await pg(); { const w = world(store), O = w.other, s = O.submit, c = O.decide; const policy = F.policy({ collection: O });
  await F.publishIntake(store, { operationRef: 'intake-p', sealed: SEALED });
  assert.equal((await w.raw('publishPolicy', c, policy, 'policy')).status, 'succeeded');
  let k = 1000;
  async function prep(lab, copies) { const m = ++k, rec = cand(m, O, s, lab === 'pendingSealed' || lab === 'refused' ? SEALED : 'Clean text.');
    for (let i = 0; i < copies; i++) { const ref = `c${m}-${i}`; await w.raw('submit', s, rec, ref);
      if (lab === 'rejected') await w.cur('rejectHeld', c, O, ref); if (lab === 'refused') assert.equal((await w.cur('publishHeld', c, O, ref)).status, 'invalid'); }
    return () => w.raw('withdraw', s, withdrawal(rec, policy, m, O, s), 'w' + m); }
  const LABS = ['pendingClean', 'pendingSealed', 'refused', 'rejected'];
  for (let i = 0; i < 3; i++) await (await prep('pendingClean', 1))(); // warmup, discarded
  for (const copies of [1, 5]) { const st = {}, rep = {};
    for (const lab of LABS) { const go = await prep(lab, copies); const b = count(); const r = await go(); st[lab] = count() - b; rep[lab] = code(r); }
    console.log(`copies=${copies} statements`, JSON.stringify(st), 'replies', JSON.stringify(rep));
    check(`replies identical (${copies})`, new Set(Object.values(rep)).size === 1 && rep.pendingClean === 'received');
    check(`control: sealed-match and refused cost = clean pending (${copies})`, st.pendingClean === st.pendingSealed && st.pendingSealed === st.refused);
    check(`DEFECT HO-4: pending costs ${st.pendingClean - st.rejected} statements more than rejected (${copies})`, st.pendingClean - st.rejected === 2 * copies); }
  // timing, 1 copy, shuffled, warmup discarded
  const T = Object.fromEntries(LABS.map(l => [l, []]));
  for (let r = 0; r < N; r++) { const order = [...LABS].sort(() => Math.random() - 0.5);
    for (const lab of order) { const go = await prep(lab, 1); const t0 = process.hrtime.bigint(); await go(); T[lab].push(Number(process.hrtime.bigint() - t0) / 1e6); } }
  const q = (a, p) => { const x = [...a].sort((u, v) => u - v); return x[Math.min(x.length - 1, Math.floor(p * x.length))]; };
  const auc = (a, b) => { let w2 = 0; for (const x of a) for (const y of b) w2 += x > y ? 1 : x === y ? 0.5 : 0; return w2 / (a.length * b.length); };
  for (const lab of LABS) console.log(`timing ${lab}: n=${T[lab].length} p25=${q(T[lab], .25).toFixed(2)} p50=${q(T[lab], .5).toFixed(2)} p75=${q(T[lab], .75).toFixed(2)} ms; AUC vs pendingClean=${auc(T[lab], T.pendingClean).toFixed(3)}`);
  console.log('note: timing grows with total held entries (full scan, N4), so later rounds are slower for all labels alike; statement counts are the primary evidence.');
}
await store.close();
console.log(`${n} checks, ${bad} failed`); process.exitCode = bad ? 1 : 0;
