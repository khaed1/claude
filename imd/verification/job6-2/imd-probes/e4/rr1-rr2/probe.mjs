// RR-1 / RR-2 probe: live-built baseline -> exportArchive -> one-relation mutation,
// digests recomputed -> import into an empty store. Usage:
//   node probe.mjs <built-candidate-checkout> [memory|pglite|all] [--negative]
// Every PASS line is printed only after assert succeeds. --negative runs a harness
// self-check with a deliberately false expectation and must exit 1.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const root = resolve(process.argv[2] ?? "");
if (!process.argv[2]) throw new Error("usage: probe.mjs <checkout> [memory|pglite|all] [--negative]");
const which = process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : "all";
const negative = process.argv.includes("--negative");
const imp = p => import(pathToFileURL(resolve(root, p)).href);
const fx = await imp("test/support/admission/fixtures.mjs");
const { openPglite } = await imp("test/support/persistence/pglite.mjs");
const { createAdmissionCuration } = await imp("dist/persistence/admission-curation.js");
const { createAdmissionOperations } = await imp("dist/persistence/admission-operations.js");
const { createAuthorizer } = await imp("dist/persistence/authz.js");
const { createArchiveService } = await imp("dist/persistence/export.js");
const { canonicalDigest, canonicalize, sha256Hex } = await imp("dist/persistence/jcs.js");
const { createMemoryStore } = await imp("dist/persistence/memory-store.js");
const { openPostgresStore } = await imp("dist/persistence/postgres/index.js");
const { ARCHIVE_FILES } = await imp("dist/persistence/contracts.js");
const { AT } = fx;
const FUTURE = "2099-01-01T00:00:00.000Z";
const IMPOSTOR = "e4-impostor";

let count = 0;
function check(name, actual, expected, extra = "") {
  assert.deepEqual(actual, expected, name);
  count++;
  console.log(`PASS ${name}: ${JSON.stringify(actual).slice(0, 120)}${extra ? " | " + extra : ""}`);
}
async function openStore(backend) {
  if (backend === "memory") return createMemoryStore();
  const client = await openPglite();
  return openPostgresStore({ client, ownsClient: true });
}
const OPERATOR = { id: "operator" };
const backup = { id: "backup", actorId: "operator", recordTypes: "*", actions: ["archive.import", "archive.export"] };
const archiveService = store => createArchiveService({ store, authorizer: createAuthorizer([backup]), clock: () => AT });
const snapshot = store => store.read(async r => ({ counts: await r.counts(),
  rows: (await r.listRevisions(0, 10000)).map(x => x.revisionId + ":" + x.sha256) }));

// ---- Live baseline through public admission write APIs only ----
async function buildLive(backend) {
  const store = await openStore(backend);
  const { core, authorizer } = fx.collections();
  const options = { store, authorizer, clock: () => AT };
  const curation = fx.curatorPublishes(createAdmissionCuration(options), options, core.decide);
  const ops = createAdmissionOperations(options);
  const run = await fx.publishIntake(store);
  const set = fx.decisionSet("core", { run });
  const asmt = fx.assessment({ run, policy: set.policy, candidate: set.candidate });
  const rvw = fx.review({ run, policy: set.policy, candidate: set.candidate, assessment: asmt });
  async function call(method, handle, record, ref) {
    const r = await method(handle.actor, handle.grant, { operationRef: ref, record });
    assert.equal(r.status, "succeeded", ref + " " + JSON.stringify(r));
    return r;
  }
  // Live refusal: same write with one relation broken; nothing may be written.
  async function refuse(label, method, handle, record, ref) {
    const before = await snapshot(store);
    const r = await method(handle.actor, handle.grant, { operationRef: ref, record });
    assert.notEqual(r.status, "succeeded", label);
    check(`${backend} live refusal ${label}`, r.status + "/" + (r.error?.code ?? "-"), r.status + "/" + (r.error?.code ?? "-"),
      "asserted status!=succeeded");
    check(`${backend} live refusal ${label} zero writes`, await snapshot(store), before);
  }
  const fut = (rec, key) => ({ ...rec, [key]: FUTURE });
  await call(curation.publishPolicy, core.decide, set.policy, "policy");
  await refuse("policy publishedBy!=actor", curation.publishPolicy, core.decide,
    { ...set.policy, publishedBy: { actorId: IMPOSTOR, basis: "x" } }, "bad-policy");
  await call(curation.submit, core.submit, set.candidate, "submit");
  await refuse("determinedAt future", curation.determine, core.determine, fut(set.determination, "determinedAt"), "bad-det");
  await call(curation.determine, core.determine, set.determination, "det");
  await refuse("assessedAt future", curation.assess, core.decide, fut(asmt, "assessedAt"), "bad-asmt-time");
  await refuse("assessedBy!=actor", curation.assess, core.decide,
    { ...asmt, assessedBy: { actorId: IMPOSTOR, basis: "x" } }, "bad-asmt-actor");
  await call(curation.assess, core.decide, asmt, "assess");
  await refuse("reviewedAt future", curation.review, core.decide, fut(rvw, "reviewedAt"), "bad-rvw-time");
  await refuse("recordedBy!=actor", curation.review, core.decide,
    { ...rvw, recordedBy: { actorId: IMPOSTOR, basis: "x" } }, "bad-rvw-actor");
  await call(curation.review, core.decide, rvw, "review");
  const [decision] = set.records;
  await refuse("decidedAt future", ops.decide, core.decide, fut(decision, "decidedAt"), "bad-decide-time");
  await call(ops.decide, core.decide, decision, "decide");
  const exported = await archiveService(store).exportArchive(OPERATOR, backup);
  check(`${backend} live baseline exportArchive`, exported.status, "succeeded");
  await store.close();
  return exported.archive;
}

// ---- Archive handling: parse, mutate one field, recompute every digest ----
const parse = a => ARCHIVE_FILES.map(n => a.files[n].trimEnd().split("\n").map(JSON.parse));
function rehash(archive, change) {
  const [rows, operations, events] = parse(archive);
  change(rows, operations, events);
  for (const row of rows) row.sha256 = canonicalDigest(row.record);
  for (const op of operations) {
    const group = rows.slice(op.events.first - 1, op.events.last);
    const evidenceRef = events[op.events.first - 1].evidenceRef;
    const expectedHeads = Object.fromEntries(group.map(r => [r.subjectId, r.previousRevisionId]));
    const request = { operationRef: op.operationRef, type: op.type, records: group.map(r => r.record), expectedHeads };
    op.requestDigest = canonicalDigest({ actorId: op.actorId, request: { ...request, evidenceRef } });
  }
  const files = {};
  const entries = ARCHIVE_FILES.map((name, i) => {
    const items = [rows, operations, events][i];
    files[name] = items.map(x => canonicalize(x) + "\n").join("");
    return { name, lines: items.length, bytes: Buffer.byteLength(files[name]), sha256: sha256Hex(files[name]) };
  });
  return { files, manifest: canonicalize({ ...JSON.parse(archive.manifest), files: entries }) + "\n" };
}
const opOf = (ops, row) => ops.find(o => o.operationRef === row.operationRef);
const rowOf = (rows, type) => { const r = rows.find(x => x.recordType === type); assert.ok(r, type); return r; };

async function importInto(backend, archive) {
  const store = await openStore(backend);
  const svc = archiveService(store);
  const res = await svc.importArchive(OPERATOR, backup, archive);
  const after = await snapshot(store);
  const re = res.status === "succeeded" ? await svc.exportArchive(OPERATOR, backup) : null;
  await store.close();
  return { res, after, re };
}
const codeOf = r => r.res.status === "succeeded" ? "succeeded" : r.res.error?.code ?? r.res.status;

const RR1 = [["admission-decision", "decidedAt"], ["admission-review", "reviewedAt"],
  ["admission-assessment", "assessedAt"], ["access-determination", "determinedAt"], ["core-archive-record", "createdAt"]];
const RR2 = [["admission-policy", "publishedBy"], ["admission-assessment", "assessedBy"], ["admission-review", "recordedBy"]];

async function runBackend(backend) {
  const base = await buildLive(backend);
  const [rows0, ops0] = parse(base);
  for (const [type, key] of RR1) {
    const row = rowOf(rows0, type);
    check(`${backend} baseline ${type}.${key} == own receipt committedAt`, row.record[key], opOf(ops0, row).committedAt);
  }
  for (const [type, key] of RR2) {
    const row = rowOf(rows0, type);
    check(`${backend} baseline ${type}.${key}.actorId == own receipt actorId`, row.record[key].actorId, opOf(ops0, row).actorId);
  }
  // Control 1: untouched round trip; re-export identical.
  const rt = await importInto(backend, base);
  check(`${backend} control untouched import`, codeOf(rt), "succeeded");
  check(`${backend} control untouched re-export identical`, canonicalize(rt.re.archive) === canonicalize(base), true);
  check(`${backend} control rehash-noop identical`, canonicalize(rehash(base, () => {})) === canonicalize(base), true);
  // Control 2: equally rehashed wrong decision authority actor -> rejected, zero writes.
  const bad = await importInto(backend, rehash(base, rows => {
    rowOf(rows, "admission-decision").record.authority.actorId = IMPOSTOR; }));
  check(`${backend} control decision authority.actorId mismatch`, codeOf(bad), "archive-invalid");
  check(`${backend} control rejection zero writes`,
    Object.values(bad.after.counts).every(n => n === 0) && bad.after.rows.length === 0, true);
  const mutate = async (label, change, show) => {
    const r = await importInto(backend, rehash(base, change));
    const code = codeOf(r);
    if (code === "succeeded") {
      const [rows, ops] = parse(r.re.archive);
      const [value, receipt] = show(rows, ops);
      check(`${backend} ${label} import`, code, "succeeded", `re-exported=${value} ownReceipt=${receipt}`);
      return { code, value };
    }
    check(`${backend} ${label} import refused zero writes`,
      Object.values(r.after.counts).every(n => n === 0) && r.after.rows.length === 0, true, "code=" + code);
    return { code };
  };
  for (const [type, key] of RR1) {
    const out = await mutate(`RR-1 ${type}.${key}=${FUTURE}`, rows => { rowOf(rows, type).record[key] = FUTURE; },
      (rows, ops) => { const row = rowOf(rows, type); return [row.record[key], opOf(ops, row).committedAt]; });
    if (out.code === "succeeded") check(`${backend} RR-1 ${type} re-exported ${key} is future`, out.value, FUTURE);
  }
  for (const [type, key] of RR2) {
    const out = await mutate(`RR-2 ${type}.${key}.actorId=${IMPOSTOR}`, rows => { rowOf(rows, type).record[key].actorId = IMPOSTOR; },
      (rows, ops) => { const row = rowOf(rows, type); return [row.record[key].actorId, opOf(ops, row).actorId]; });
    if (out.code === "succeeded") check(`${backend} RR-2 ${type} re-exported ${key}.actorId`, out.value, IMPOSTOR);
  }
  if (negative) {
    console.log("NEGATIVE-CONTROL: asserting untouched import is archive-invalid; this must throw and exit 1");
    check(`${backend} negative harness control`, codeOf(rt), "archive-invalid");
  }
}

for (const b of which === "all" ? ["memory", "pglite"] : [which]) await runBackend(b);
console.log(`SUMMARY ${count} assertions; exit 0`);
