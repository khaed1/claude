// held-state probe (Job 6.2, visibility-checks-e2). Usage: node probe.mjs /abs/built-checkout-of-1bf63b5 [memory|pglite]
// Adapted helper h.mjs from admission-security-e1/held-observability. Lines starting "ok"/"FAIL" assert OBSERVED behaviour.
import { F, world, openStore, handle, ok, code, cand, views, check, done } from './h.mjs';
import { execFileSync } from 'node:child_process';
const CAND = process.argv[2], kind = process.argv[3] ?? 'memory';
const tree = execFileSync('git', ['-C', CAND, 'rev-parse', 'HEAD^{tree}']).toString().trim();
console.log('store:', kind, 'tree:', tree, 'node:', process.version);
check('candidate tree f18cdfc', tree === 'f18cdfc2c1963a8e68cc539d51619dc8a66cf0c1');
const st = (l, r) => l.find(x => x.operationRef === r)?.state ?? 'absent';

console.log('\n== A. role transition vs unchanged-role control, per prior state');
for (const pre of ['held', 'rejected', 'withdrawn']) for (const promote of [false, true]) {
 const store = await openStore(kind), w = world(store), O = w.other;
 await ok(w.raw('publishPolicy', O.decide, F.policy({ collection: O }), 'policy'));
 const rec = cand(1, O, O.submit);
 const first = await w.raw('submit', O.submit, rec, 'r1');
 if (pre === 'rejected') await ok(w.cur('rejectHeld', O.decide, O, 'r1'));
 if (pre === 'withdrawn') { const d = F.decisionSet('withdrawn', { serial: 2, policy: F.policy({ collection: O }), candidate: rec, collection: O }).decision; await w.raw('withdraw', O.submit, d, 'wd'); }
 const before = { list: st(await w.list(O.decide, O), 'r1'), status: (await w.ops.status('r1')).status, ledger: JSON.stringify((await views(store, w)).ledger) };
 const nd = handle(O, 'admission.decide', 'submitter-2', 'new-decide');
 const w2 = promote ? world(store, { extra: [nd], curators: ['curator-2', 'submitter-2'] }) : world(store), P = w2.other;
 const retry = await w2.raw('submit', P.submit, rec, 'r1');
 const s = await w2.ops.status('r1'), after = st(await w2.list(P.decide, P), 'r1');
 const ledgerChanged = JSON.stringify((await views(store, w2)).ledger) !== before.ledger;
 const pub = await w2.cur('publishHeld', P.decide, P, 'r1'), afterPub = st(await w2.list(P.decide, P), 'r1');
 const rej = await w2.cur('rejectHeld', P.decide, P, 'r1'), afterRej = st(await w2.list(P.decide, P), 'r1');
 console.log(`${pre} ${promote ? 'PROMOTED' : 'control '}: first ${code(first)}; before list=${before.list} status=${before.status}; retry ${code(retry)} receipt.actorId=${retry.receipt?.actorId ?? '-'}; status=${s.status}; ledgerChanged=${ledgerChanged}; list=${after}; publishHeld ${code(pub)} -> ${afterPub}; rejectHeld ${code(rej)} -> ${afterRej}`);
 if (!promote) check(`control(${pre}): retry 'received', status unknown, ledger unchanged, private state unchanged`, retry.status === 'received' && s.status === 'unknown' && !ledgerChanged && after === pre);
 else check(`DEFECT(${pre}): public succeeded while private list says '${afterRej}'`, retry.status === 'succeeded' && s.status === 'succeeded' && ledgerChanged && afterRej !== 'published');
 await store.close();
}

console.log('\n== B. size bounds: receipt vs publication (configured limits)');
for (const limits of [{ maxRecordBytes: 20000, maxRequestBytes: 60000 }, {}]) {
 const L = { maxRecordBytes: 262144, maxRequestBytes: 1048576, ...limits };
 const store = await openStore(kind), w = world(store, { limits }), O = w.other;
 await ok(w.raw('publishPolicy', O.decide, F.policy({ collection: O }), 'policy'));
 const base = JSON.stringify(cand(1, O, O.submit, 'x')).length - 1; let i = 10;
 const sz = n => Buffer.byteLength(JSON.stringify(cand(1, O, O.submit, 'x'.repeat(n))));
 const tryN = async n => { const ref = 'b' + (i++); const r = await w.raw('submit', O.submit, cand(i, O, O.submit, 'x'.repeat(n)), ref); const p = r.status === 'received' ? await w.cur('publishHeld', O.decide, O, ref) : null; return { n, bytes: sz(n), sub: code(r), pub: p ? code(p) : '-' }; };
 const recN = L.maxRecordBytes - base, reqN = L.maxRequestBytes - base;
 console.log(`limits ${JSON.stringify(L)}; record JSON with empty scope ~${base} B`);
 const rows = [];
 for (const n of [recN - 600, recN - 300, recN - 50, recN + 50, recN + 1000, reqN - 2000, reqN + 2000]) rows.push(await tryN(n));
 for (const r of rows) console.log(`  scope ${r.n} (record ~${r.bytes} B): submit ${r.sub}; curator publish ${r.pub}`);
 const gap = rows.filter(r => r.sub === 'received' && r.pub === 'invalid/limit-exceeded');
 check(`DEFECT(HO-3 confirmed): ${gap.length} sizes answered 'received' yet refused at publication for maxRecordBytes`, gap.length > 0);
 check('control: well under maxRecordBytes publishes', rows[0].pub === 'succeeded');
 check('control: over maxRequestBytes refused at receipt', rows.at(-1).sub === 'invalid/limit-exceeded');
 await store.close();
}
done();
