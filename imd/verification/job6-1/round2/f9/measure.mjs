// F9 measurement (not part of the repository). Usage:
//   TESSERA_PG_URL=postgres://... node measure.mjs <worktree> <targets,comma-separated>
// Builds one admission ledger on real PostgreSQL, growing it with verified intakes
// (every other one with a held seal), and at each target size times one call of
// each operation and view several times. Writer-lock hold = the time a concurrent
// empty writer transaction waits while the measured write runs.
import { randomUUID } from "node:crypto";

const [W, list = "100,1000,5000,20000"] = process.argv.slice(2);
const targets = list.split(",").map(Number);
const F = await import(W + "/test/support/admission/fixtures.mjs");
const { createAdmissionOperations } = await import(W + "/dist/persistence/admission-operations.js");
const { createPgSqlClient } = await import(W + "/dist/persistence/pg-client.js");
const { openPostgresStore } = await import(W + "/dist/persistence/postgres/index.js");

const schema = "f9_" + randomUUID().replaceAll("-", "");
const url = s => { const u = new URL(process.env.TESSERA_PG_URL); u.searchParams.set("options", `-c search_path=${s}`); return u.href; };
const admin = createPgSqlClient(url("pg_catalog"));
await admin.query(`CREATE SCHEMA "${schema}"`);
const store = await openPostgresStore({ client: createPgSqlClient(url(schema)), ownsClient: true });
const config = F.collections();
const { core } = config;
const ops = createAdmissionOperations({ store, authorizer: config.authorizer, clock: () => F.AT });
const ok = r => { if (r.status !== "succeeded" && r.status !== "received") throw new Error(JSON.stringify(r)); return r; };
const call = (m, h, record, operationRef) => ops[m](h.actor, h.grant, { operationRef, record });

const pol = F.policy();
ok(await call("publishPolicy", core.decide, pol, "policy"));
// A Registry archive record to read back at every size.
const reg = F.decisionSet("registry", { policy: pol, serial: 2 });
ok(await call("submit", core.submit, reg.candidate, "reg-sub"));
ok(await ops.publishHeld(core.decide.actor, core.decide.grant, { operationRef: "reg-sub", collectionId: core.collectionId }));
ok(await call("decide", core.decide, reg.decision, "reg-dec"));
const archiveId = reg.archives[0].archiveRecordId;

const ms = async fn => { const t = performance.now(); const r = await fn(); return [performance.now() - t, r]; };
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
async function lockWait(work) {
  // Start the write, then an empty writer; the empty one waits for the lock.
  const started = work();
  await new Promise(r => setTimeout(r, 2));
  const [wait] = await ms(() => store.transact(async () => {}));
  await started;
  return wait;
}

let intakes = 0, serial = 1000, held = 0;
const rows = [];
for (const target of targets) {
  const t0 = performance.now();
  for (;;) {
    const { revisions } = await store.read(r => r.counts());
    if (revisions >= target) break;
    const sealed = intakes % 2 === 0;
    await F.publishIntake(store, { operationRef: "i" + intakes, ...(sealed ? { sealed: "Sealed detail number " + intakes + " with several words" } : {}) });
    if (sealed) held++;
    intakes++;
  }
  const build = (performance.now() - t0) / 1000;
  const sample = { hold: [], publish: [], decide: [], record: [], search: [], searchType: [], lockDecide: [], lockPublish: [] };
  for (let i = 0; i < 3; i++) {
    serial++;
    const set = F.decisionSet("declined", { policy: pol, serial, candidate: F.candidate({ serial, withoutIntake: true }) });
    const ref = "s" + serial;
    sample.hold.push((await ms(() => call("submit", core.submit, set.candidate, ref).then(ok)))[0]);
    const publish = () => ops.publishHeld(core.decide.actor, core.decide.grant, { operationRef: ref, collectionId: core.collectionId }).then(ok);
    if (i === 0) sample.lockPublish.push(await lockWait(publish));
    else sample.publish.push((await ms(publish))[0]);
    const decide = () => call("decide", core.decide, set.decision, "d" + serial).then(ok);
    if (i === 0) sample.lockDecide.push(await lockWait(decide));
    else sample.decide.push((await ms(decide))[0]);
    sample.record.push((await ms(() => ops.getArchiveRecord(archiveId)))[0]);
    sample.search.push((await ms(() => ops.search({ limit: 50 })))[0]);
    sample.searchType.push((await ms(() => ops.search({ recordType: "admission-decision", limit: 50 })))[0]);
  }
  const { revisions, events } = await store.read(r => r.counts());
  const row = { target, revisions, events, intakes, heldSealIntakes: held, buildSeconds: +build.toFixed(1),
    ...Object.fromEntries(Object.entries(sample).map(([k, v]) => [k + "Ms", +median(v).toFixed(1)])) };
  rows.push(row);
  console.log(JSON.stringify(row));
}
await store.close();
await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
await admin.close();
