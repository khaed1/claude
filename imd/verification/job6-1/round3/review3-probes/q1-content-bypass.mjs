// Content identity: which re-uploads of the recused package stay bound?
import { F, setup, intakeWith, baseFiles, by, selfRecusal, assessBy, variant, log, canonicalDigest } from "./h3.mjs";
const store = F.openMemory ? (await import(F.W ?? "./h3.mjs"), null) : null;
const { createMemoryStore } = await import("./h3.mjs");
async function scenario(label, files, { outcome = "core", maxRecordBytes } = {}) {
  const st = createMemoryStore(); const s = setup(st);
  const P = await intakeWith(st, "inspection-p", baseFiles());
  const set1 = F.decisionSet("core", { run: P, collection: s.other });
  await s.c(s.cur.publishPolicy, s.h.A, set1.policy, "policy");
  await s.c(s.cur.submit, s.other.submit, set1.candidate, "s1");
  const ctx = { collection: s.other, policy: set1.policy, candidate: set1.candidate };
  const rec = await s.c(s.cur.review, s.h.A, selfRecusal(ctx, 2, s.A), "recuse-a");
  const Q = await intakeWith(st, "inspection-q", files, maxRecordBytes);
  // Recused A submits the re-upload directly, new wording, then admits it.
  const c2 = variant(s, Q, 5, "A checkpoint uploaded again.", { submittedBy: by(s.h.ASubmit) });
  const sub = await s.c(s.cur.submit, s.h.ASubmit, c2, "s2");
  const set2 = F.decisionSet(outcome, { run: Q, collection: s.other, serial: 5, policy: set1.policy, candidate: c2 });
  const det = await s.c(s.ops.determine, s.other.determine, set2.determination, "det");
  const dec = await s.c(s.ops.decide, s.h.A, set2.decision, "d2");
  // bytes admitted vs recused package
  const pSha = new Set(P.parts.flatMap(p => p.components.map(c => c.fingerprints[0].digest)));
  const admitted = set2.archives.find(a => a.recordType === "core-archive-record");
  const qComps = new Map(Q.parts.flatMap(p => p.components.map(c => [p.revisionId + "/" + c.entryKey, c.fingerprints[0].digest])));
  const keys = admitted ? admitted.scope.manifests.flatMap(m => m.entryKeys.map(k => qComps.get(m.manifestRevisionId + "/" + k))) : [];
  const same = keys.length && keys.every(k => pSha.has(k)) ? `${keys.length}/${pSha.size} files, all from recused package` : false;
  log(`${label.padEnd(58)} recuse=${rec} submit=${sub} det=${det} decide(${outcome})=${dec} admitted-bytes==recused-package:${same}`);
}
const b = baseFiles();
await scenario("identical files", b);
await scenario("identical files, reversed order", [...b].reverse());
await scenario("identical files, other part split (maxRecordBytes 4000)", b, { maxRecordBytes: 4000 });
await scenario("identical files + one extra file, partial excl. extra", [...b, { path: "zz-readme.txt", size: 1, sha256: canonicalDigest("x"), findings: [], incomplete: false }], { outcome: "partial" });
await scenario("identical bytes, one file renamed", b.map((f, i) => i === 0 ? { ...f, path: "renamed-0.pkl" } : f));
await scenario("identical bytes, all under a subdirectory", b.map(f => ({ ...f, path: "v2/" + f.path })));
await scenario("identical bytes, path case changed", b.map(f => ({ ...f, path: f.path.toUpperCase() })));
await scenario("identical bytes, one file duplicated under a 2nd path", [...b, { ...b[0], path: "copy-of-0.pkl" }], { outcome: "partial" });
await scenario("identical minus the smallest file (12 of 13)", b.slice(1));
