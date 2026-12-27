// Tampering inside an exported archive: every row and file hash recomputed, so only the
// manifest-part checks (and ledger checks) stand between the forgery and a successful import.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const R = process.argv[2];
const { createIntakeService } = await import(R + "/dist/intake/index.js");
const { createArchiveService, createAuthorizer, createMemoryStore, readArchive } = await import(R + "/dist/persistence/index.js");
const { canonicalize, canonicalDigest } = await import(R + "/dist/persistence/jcs.js");
const { inspection } = await import(R + "/test/support/intake-adapters.mjs");

const actor = { id: "tamper" };
const grant = { id: "scan", actorId: actor.id, recordTypes: "*", actions: ["intake.run"] };
const backup = { ...grant, id: "backup", actions: ["archive.export", "archive.import"] };
const authorizer = createAuthorizer([grant, backup]);
const dir = await mkdtemp(join(await realpath(tmpdir()), "tamper-"));
const entries = Array.from({ length: 2000 }, (_, i) => [`shard-${String(i).padStart(5, "0")}.dat`, `bytes-${i}`]);
const store = createMemoryStore();
const api = createIntakeService({ store, authorizer, owner: "t", scannerVersion: "t-1", runner: inspection(entries) });
const result = await api.start(actor, grant, { operationRef: "tamper-1", path: dir, kind: "directory" });
assert.equal(result.status, "succeeded", result.error?.code ?? result.code);
const exported = await createArchiveService({ store, authorizer }).exportArchive(actor, backup);
assert.equal(exported.status, "succeeded");
const good = exported.archive;
readArchive(good);

const sha = s => createHash("sha256").update(s).digest("hex");
const REV = Object.keys(good.files)[0];
function rebuild(mutateRows) {
  const rows = good.files[REV].trimEnd().split("\n").map(l => JSON.parse(l));
  mutateRows(rows);
  const text = rows.map(r => canonicalize(r) + "\n").join("");
  const manifest = JSON.parse(good.manifest);
  manifest.files[0] = { ...manifest.files[0], lines: rows.length, bytes: Buffer.byteLength(text), sha256: sha(text) };
  manifest.counts = { ...manifest.counts, revisions: rows.length };
  return { files: { ...good.files, [REV]: text }, manifest: canonicalize(manifest) + "\n" };
}
const rows0 = good.files[REV].trimEnd().split("\n").map(l => JSON.parse(l));
const disp = rows0.find(r => r.record.recordType === "intake-disposition").record;
const parts = disp.partRevisionIds;
console.log("parts:", parts.length);
const rehash = r => { r.sha256 = canonicalDigest(r.record); };
const byRev = (rows, id) => rows.find(r => r.revisionId === id);
const dispRow = rows => rows.find(r => r.record.recordType === "intake-disposition");

const cases = {
  "part content altered (row and file hashes recomputed)": rows => { const r = byRev(rows, parts[1]); r.record.components[0].relationship = "byteLength=999"; rehash(r); },
  "part removed (counts recomputed)": rows => { rows.splice(rows.indexOf(byRev(rows, parts[2])), 1); },
  "component moved between parts": rows => { const a = byRev(rows, parts[1]), b = byRev(rows, parts[2]); b.record.components.unshift(a.record.components.pop()); rehash(a); rehash(b); },
  "parts reordered in the disposition (disposition rehashed)": rows => { const d = dispRow(rows); [d.record.partRevisionIds[1], d.record.partRevisionIds[2]] = [d.record.partRevisionIds[2], d.record.partRevisionIds[1]]; rehash(d); },
  "part altered and partsDigest recomputed (disposition rehashed, ledger untouched)": rows => {
    const r = byRev(rows, parts[1]); r.record.components[0].relationship = "byteLength=999"; rehash(r);
    const d = dispRow(rows); d.record.partsDigest = canonicalDigest(d.record.partRevisionIds.map(id => byRev(rows, id).sha256)); rehash(d); },
};
let failed = 0;
for (const [name, mutate] of Object.entries(cases)) {
  const forged = rebuild(mutate);
  let read = "accepted";
  try { readArchive(forged); } catch (e) { read = "rejected (" + (e.code ?? e.message) + ")"; }
  const target = createMemoryStore();
  const imported = await createArchiveService({ store: target, authorizer }).importArchive(actor, backup, forged);
  const revs = (await target.read(r => r.counts())).revisions;
  const ok = read.startsWith("rejected") && imported.status !== "succeeded" && revs === 0;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: readArchive ${read}; import ${imported.status}; revisions after import ${revs}`);
}
const restored = createMemoryStore();
const clean = await createArchiveService({ store: restored, authorizer }).importArchive(actor, backup, good);
console.log(`control: untampered import ${clean.status}, revisions ${(await restored.read(r => r.counts())).revisions}`);
await rm(dir, { recursive: true, force: true });
process.exitCode = failed ? 1 : 0;
