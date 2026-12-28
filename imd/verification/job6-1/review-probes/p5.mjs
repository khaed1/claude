import { F, W, createMemoryStore, call, log, setup, exportStore, writeArchiveDir } from "./h.mjs";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
const SEAL = "SealedCanaryZ93k1 secret payload words here now";
const base = "/tmp/claude-0/s/737402252396/scratchpad/j61/review-scratch/arch";
function inspect(dir, args) {
  try { const out = execFileSync(process.execPath, [W + "/dist/cli/inspect.js", "--archive", dir, ...args, "--json"], { encoding: "utf8" }); return { code: 0, out }; }
  catch (e) { return { code: e.status, out: String(e.stdout) }; }
}
for (const outcome of ["core", "registry", "both", "partial", "deferred", "declined", "withdrawn", "superseded"]) {
  const store = createMemoryStore(); const s = await setup(store); const { core } = s.C;
  const run = await F.publishIntake(store, { sealed: SEAL, restricted: "RestrictedCanaryQ7 detail" });
  const set = F.decisionSet(outcome, { run, ...(outcome === "superseded" ? { replacement: "core" } : {}) });
  await call(s.ops.publishPolicy, core.decide, set.policy, "policy");
  await call(s.ops.submit, core.submit, set.candidate, "submit");
  if (set.determination) await call(s.ops.determine, core.determine, set.determination, "det");
  if (set.prior) log("  prior", await call(s.ops.decide, core.decide, set.prior, "prior"));
  const r = await call(outcome === "withdrawn" ? s.ops.withdraw : s.ops.decide, outcome === "withdrawn" ? core.submit : core.decide, set.decision, "decide");
  const dir = mkdtempSync(base + "-" + outcome + "-");
  rmSync(dir, { recursive: true }); execFileSync("mkdir", [dir]);
  await writeArchiveDir(dir, await exportStore(store));
  const a = inspect(dir, ["--type", "intake-disposition"]);
  const b = inspect(dir, ["--subject", run.intake.intakeId]);
  const c = inspect(dir, ["--revision", run.intake.intakeRevisionId]);
  const d = inspect(dir, ["--admission"]);
  const e = set.archives[0] ? inspect(dir, ["--archive-record", set.archives[0].archiveRecordId]) : { code: "-", out: "" };
  const f = inspect(dir, ["--incoming", "--revision", run.parts[0].revisionId]);
  const g = inspect(dir, ["--type", "finding"]);
  const all = [a, b, c, d, e, f, g].map(x => x.out).join("");
  log(outcome.padEnd(11), "decide:", r, "| exits type/subj/rev/adm/arch/incoming/finding:", [a, b, c, d, e, f, g].map(x => x.code).join("/"),
    "| items:", JSON.parse(a.out || "{}").items?.length, "| leak:", /SealedCanary|RestrictedCanary|Z93k1|Q7 detail/.test(all));
  await store.close();
}
