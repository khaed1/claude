// Tessera Job 6.2, item recusal-limits (batch participation-checks-e2).
// Usage: node probe.mjs <built checkout of 1bf63b5>. Offline, in memory, synthetic data only.
// Every step uses the public admission operations. Exit 0: every expectation held.
import path from "node:path";
import { pathToFileURL } from "node:url";
const root = path.resolve(process.argv[2] ?? ".");
const load = p => import(pathToFileURL(path.join(root, p)).href);
const F = await load("test/support/admission/fixtures.mjs");
const { readAdmissionIntake } = await load("dist/admission/intake.js");
const { canonicalIntakeRequest, intakeRequestDigest } = await load("dist/intake/identity.js");
const { projectIntake } = await load("dist/intake/projection.js");
const { createIntakePublication } = await load("dist/intake/publication.js");
const { createAdmissionOperations } = await load("dist/persistence/admission-operations.js");
const { createAuthorizer } = await load("dist/persistence/authz.js");
const { createArchiveService, restoreArchive } = await load("dist/persistence/export.js");
const { claimIntake } = await load("dist/persistence/intake-state.js");
const { canonicalDigest } = await load("dist/persistence/jcs.js");
const { createMemoryStore } = await load("dist/persistence/memory-store.js");

let fail = 0, pass = 0;
const ok = "succeeded", no = "denied";
function check(label, got, want) {
  got === want ? pass++ : fail++;
  console.log(`${got === want ? "PASS" : "FAIL"} ${label}: ${got}${got === want ? "" : " (expected " + want + ")"}`);
}
const section = s => console.log("\n== " + s);

// Curators A,B,C,D of collection 2; Tessera Core is collection 1. A..D also hold issued
// decide grants for Core, so a Core refusal shows the configured authority, not a missing grant.
const grants = [], H = {};
for (const n of [1, 2]) for (const who of ["A", "B", "C", "D", "sx", "sy", "sz"]) {
  for (const action of ["admission.submit", "admission.decide", "access.determine"]) {
    if (who[0] === "s" && action !== "admission.submit") continue;
    const grant = { id: `${who}-${n}-${action}`, actorId: who, actions: [action], recordTypes: "*", collectionId: F.id("collection", n) };
    grants.push(grant);
    H[`${who}${n}${action.split(".")[1]}`] = { actor: { id: who }, grant };
  }
}
const col = n => ({ number: n, collectionId: F.id("collection", n), curator: "A",
  submit: H[`sx${n}submit`], decide: H[`A${n}decide`], determine: H[`A${n}determine`] });
const other = col(2), core = col(1);

function world(n = 2, store = createMemoryStore()) {
  let serial = 1, revision = 500000;
  const w = { n, c: col(n), store, prior: new Map() };
  w.configure = (authority, curators = ["A", "B", "C", "D"]) => {
    w.ops = createAdmissionOperations({ store, clock: () => F.AT, authorizer: createAuthorizer(grants, {
      tesseraCore: { collectionId: core.collectionId, designatedAuthority: authority },
      collections: [{ collectionId: other.collectionId, curators }] }) });
  };
  w.configure("A");
  const h = (who, what, k = n) => H[who + k + what];
  const status = r => r.status === ok || r.status === "received" ? r.status : r.error.code;
  const call = async (m, handle, record) => {
    w.ref = "op-" + ++serial;
    return status(await w.ops[m](handle.actor, handle.grant, { operationRef: w.ref, record }));
  };
  w.must = async p => { const r = await p; if (r !== ok) throw new Error("setup step: " + r); };
  w.intake = async (name, seeds) => {
    const actor = { id: "inspector" }, grant = { id: "inspect", actorId: "inspector", recordTypes: "*", actions: ["intake.run", "intake.release"] };
    const request = { path: "inputs", scannerVersion: "scanner-1", policyDigest: canonicalDigest("policy") };
    const operationRef = "intake-" + name;
    const files = seeds.map((s, i) => ({ path: `${name}-${i}.bin`, size: 100, sha256: canonicalDigest(s), findings: [], incomplete: false }));
    const projection = projectIntake({ ...request, operationRef, timestamp: F.AT, outcome: "observed", files }, { maxRecordBytes: 2400 });
    const [, first, disposition] = projection.publicRecords;
    const requestDigest = intakeRequestDigest(canonicalIntakeRequest("intake.run", { actorId: actor.id, capabilityId: grant.id }, request));
    const lease = await store.transact(async tx => {
      await claimIntake(tx, { operationRef, requestDigest, at: F.AT });
      return claimIntake.lease.acquire(tx, { operationRef, requestDigest, at: F.AT, owner: "w" });
    });
    const r = await createIntakePublication({ store, authorizer: createAuthorizer([grant]), clock: () => F.AT })
      .publish(actor, grant, { ...request, operationRef, projection, owner: "w", fence: lease.lease.fence });
    if (r.status !== ok) throw new Error(JSON.stringify(r));
    const facts = await store.transact(tx => readAdmissionIntake(tx, disposition.revisionId));
    return { parts: [first, ...(projection.continuations ?? [])], facts, intake: { intakeId: facts.intakeId, intakeRevisionId: facts.intakeRevisionId } };
  };
  w.setPolicy = async (k = n) => { w.policy = F.policy({ collection: col(k), serial: ++serial });
    await w.must(call("publishPolicy", h("A", "decide", k), w.policy)); };
  const by = handle => ({ actorId: handle.actor.id, capabilityId: handle.grant.id, action: handle.grant.actions[0], basis: "Collection charter." });
  w.make = (who, run, description, k = n) => F.candidate({ collection: col(k), serial: ++serial, run, withoutIntake: !run },
    { subject: { kind: "unresolved", description }, submittedBy: by(h(who, "submit", k)) });
  w.revise = (c, description, who = c.submittedBy.actorId) => ({ ...c, subject: { kind: "unresolved", description },
    submittedBy: by(h(who, "submit")), revisionId: F.rev(++revision), previousRevisionId: c.revisionId, revisionReason: "Clarified." });
  w.submit = (who, c, k = n) => call("submit", h(who, "submit", k), c);
  w.publish = async (who, ref = w.ref, k = n) => status(await w.ops.publishHeld(h(who, "decide", k).actor, h(who, "decide", k).grant,
    { operationRef: ref, collectionId: F.id("collection", k) }));
  w.add = async (who, run, description, publisher = "D", k = n) => {
    const c = w.make(who, run, description, k);
    const r = await w.submit(who, c, k);
    if (r === "received") await w.must(w.publish(publisher, w.ref, k)); else if (r !== ok) throw new Error(r);
    return c;
  };
  const entry = (actorId, replacement) => ({ actorId, conflict: "Publisher employee.", scope: "This model.", replacement });
  w.review = (who, c, recusals) => call("review", h(who, "decide"), F.review({ collection: w.c, serial: ++serial, policy: w.policy, candidate: c },
    { assessments: [], reviewers: [{ actorId: "panel" }], recordedBy: { actorId: who, basis: "Collection charter." }, recusals }));
  w.recuse = (who, c, kind = "pending") => w.review(who, c, [entry(who, kind === "pending" ? { kind } : { kind, reason: "Charter names a successor." })]);
  w.designate = (who, c, recused, designee) => w.review(who, c, [entry(recused, { kind: "designated", actorId: designee, process: "Charter." })]);
  w.assess = (who, c, k = n) => call("assess", h(who, "decide", k), F.assessment({ collection: col(k), serial: ++serial, policy: w.policy, candidate: c },
    { assessedBy: { actorId: who, basis: "Collection charter." } }));
  w.determine = async (run, options = {}) => { const d = F.determination({ collection: w.c, serial: ++serial, run, ...options });
    const r = await call("determine", w.c.determine, d); if (r === ok) run.access = d; return r; };
  w.decide = async (who, outcome, c, run, recusals = []) => {
    if (outcome === "core" && !run.access) await w.must(w.determine(run));
    const d = F.decisionSet(outcome, { collection: w.c, serial: ++serial, policy: w.policy, candidate: c, run,
      determination: run.access, prior: w.prior.get(c.candidateId) }).decision;
    const r = await call("decide", h(who, "decide"), { ...d, recusals, authority: { ...by(h(who, "decide")) } });
    if (r === ok) w.prior.set(c.candidateId, d);
    return r;
  };
  w.reassess = (who, c) => call("reassess", h(who, "decide"), F.reassessment({ collection: w.c, serial: ++serial, decision: w.prior.get(c.candidateId) },
    { requestedBy: by(h(who, "decide")) }));
  w.discloseDesignated = (who, designee) => [entry(who, { kind: "designated", actorId: designee, process: "Charter." })];
  w.disclosePending = who => [entry(who, { kind: "pending" })];
  return w;
}

// One fresh store per cell, so no probe step affects another.
async function matrix(name, build, expected) {
  const steps = { "A assess": (w, y) => w.assess("A", y), "A decide core": (w, y, u) => w.decide("A", "core", y, u),
    "B assess": (w, y) => w.assess("B", y), "B defer": (w, y, u) => w.decide("B", "deferred", y, u),
    "B decide core": (w, y, u) => w.decide("B", "core", y, u), "C decide core": (w, y, u) => w.decide("C", "core", y, u) };
  let i = 0, bad = false; const line = [];
  for (const [step, run] of Object.entries(steps)) {
    const { w, y, u } = await build();
    const got = await run(w, y, u), want = expected[i++] ? ok : no;
    got === want ? pass++ : fail++; if (got !== want) bad = true;
    line.push(`${step} ${got === ok ? "ok" : got}${got === want ? "" : " (expected " + want + ")"}`);
  }
  console.log(`${bad ? "FAIL" : "PASS"} ${name}: ${line.join("; ")}`);
}

section("1. RL-1/RE-L1: revisions of recused X (collection 2, curators A-D; A recused on X, replacement pending)");
async function rl1(phase) {
  const w = world(); const p = await w.intake("p", ["p1", "p2"]), u = await w.intake("u", ["u1", "u2"]);
  await w.setPolicy();
  let x = await w.add("sx", p, "Model alpha."); const y = await w.add("sy", u, "Model beta.");
  await w.must(w.recuse("A", x));
  if (phase === "none") return { w, x, y, u, p };
  const x2 = w.revise(x, "Model beta.");
  if (await w.submit("sx", x2) !== "received") throw new Error("not held");
  if (phase === "held") return { w, x, y, u, p };
  await w.must(w.publish("D")); x = x2;
  if (phase === "published") return { w, x, y, u, p };
  if (phase === "reverted") { x = w.revise(x2, "Model alpha."); await w.submit("sx", x); await w.must(w.publish("D")); }
  if (phase === "designated on X") await w.must(w.designate("B", x, "A", "C"));
  if (phase === "designated on Y") await w.must(w.designate("B", y, "A", "C"));
  return { w, x, y, u, p };
}
const T = true, N = false;
const cells = { none: [T, T, T, T, T, T], held: [T, T, T, T, T, T], published: [N, N, T, T, N, N], reverted: [N, N, T, T, N, N],
  "designated on X": [N, N, T, N, N, T], "designated on Y": [N, N, T, N, N, T] };
for (const [phase, row] of Object.entries(cells)) await matrix(`Y, X revision ${phase}`, () => rl1(phase), row);

section("2. RL-1: who can revise and publish, and recovery");
{
  const { w, x, y, u } = await rl1("none"); const x2 = w.revise(x, "Model beta.", "sy");
  await w.submit("sy", x2); check("another submitter's revision of X, published by D", await w.publish("D"), no);
  const x3 = w.revise(x, "Model beta."); await w.submit("sx", x3); const ref = w.ref;
  check("X's own submitter; recused A publishes it", await w.publish("A", ref), no);
  check("X's own submitter; unrecused D publishes it", await w.publish("D", ref), ok);
  check("recused A designates a replacement on Y", await w.designate("A", y, "A", "C"), no);
  check("unrecused B designates itself on Y", await w.designate("B", y, "A", "B"), no);
  check("D restates A's recusal as not-required to lift the freeze", await w.review("D", y, [{ actorId: "A", conflict: "None.", scope: "None.",
    replacement: { kind: "not-required", reason: "Unrelated." } }]), no);
  const y2 = await w.add("sy", u, "Model beta, resubmitted.");
  check("recovery: Y's package under a new candidate id and description, A assesses", await w.assess("A", y2), ok);
  check("recovery: B admits it to Core class while old Y stays frozen", await w.decide("B", "core", y2, u), ok);
  const v = world(); const p = await v.intake("p", ["p1"]), q = await v.intake("u", ["u1"]); await v.setPolicy();
  const own = await v.add("D", p, "Model alpha."), t = await v.add("sy", q, "Model beta."); await v.must(v.recuse("A", own));
  check("X submitted by curator D: D revises it with no hold or second curator", await v.submit("D", v.revise(own, "Model beta.")), ok);
  check("  and B's decision on unrelated Y is then frozen", await v.decide("B", "core", t, q), no);
  const m = await rl1("published"); m.w.configure("A", ["A", "B"]);
  check("two-curator collection: B decides Y", await m.w.decide("B", "core", m.y, m.u), no);
  check("two-curator collection: B designates itself", await m.w.designate("B", m.y, "A", "B"), no);
}

section("3. RL-2/RE-L2: unrelated packages, identical generic description against one character less (collection 2)");
async function rl2(description) {
  const w = world(); const p = await w.intake("p", ["p1", "p2"]), u = await w.intake("u", ["u1", "u2"]);
  await w.setPolicy(); const x = await w.add("sx", p, "Unknown model."), y = await w.add("sy", u, description);
  await w.must(w.recuse("A", x)); return { w, x, y, u };
}
await matrix("identical 'Unknown model.'", () => rl2("Unknown model."), [N, N, T, T, N, N]);
await matrix("one character less 'Unknown model'", () => rl2("Unknown model"), [T, T, T, T, T, T]);
{
  const w = world(); await w.setPolicy(); const x = await w.add("sx", undefined, "Unknown model.");
  const list = []; for (let i = 0; i < 25; i++) list.push(await w.add("sy", undefined, "Unknown model."));
  await w.must(w.recuse("A", x)); let bound = 0;
  for (const c of list) if (await w.assess("A", c) === no) bound++;
  check("breadth: later-bound candidates sharing the text, of 25", bound, 25);
  const late = w.make("sy", undefined, "Unknown model."); await w.submit("sy", late);
  check("a new held submission with that text: A publishes", await w.publish("A"), no);
  check("the same request: unrecused D publishes", await w.publish("D"), ok);
  const collection2Policy = w.policy; await w.setPolicy(1);
  const k = await w.add("sy", undefined, "Unknown model.", "A", 1);
  check("other-collection control: A assesses the same text in collection 1", await w.assess("A", k, 1), ok);
  w.policy = collection2Policy;
}

section("4. Tessera Core: A is the only designated authority");
async function coreWorld(kind) {
  const w = world(1); const p = await w.intake("p", ["p1", "p2"]), u = await w.intake("u", ["u1", "u2"]), z = await w.intake("z", ["z1"]);
  await w.setPolicy(); const x = await w.add("sx", p, "Unknown model.", "A"), y = await w.add("sy", u, "Unknown model.", "A");
  const y1 = await w.add("sy", z, "Unknown model", "A"); if (kind === "admitted") await w.must(w.decide("A", "core", y, u));
  await w.must(w.recuse("A", x, kind === "not-required" ? kind : "pending")); return { w, x, y, y1, u, z };
}
{
  const { w, x, y, y1, u, z } = await coreWorld();
  check("A decides generic Y", await w.decide("A", "core", y, u), no);
  check("A defers generic Y", await w.decide("A", "deferred", y, u), no);
  check("A decides one-character control", await w.decide("A", "core", y1, z), ok);
  check("A designates B on X", await w.designate("A", x, "A", "B"), no);
  check("B, holding an issued Core decide grant, designates C", await w.designate("B", x, "A", "C"), no);
  check("B, holding an issued Core decide grant, defers Y", await w.decide("B", "deferred", y, u), no);
  await w.submit("sx", w.revise(x, "Model gamma.")); const ref = w.ref;
  check("post-recusal revision of X: A publishes", await w.publish("A", ref), no);
  check("post-recusal revision of X: B publishes", await w.publish("B", ref), no);
  const y2 = await w.add("sy", u, "Unknown model, archive copy 2.", "A");
  check("recovery without reconfiguration: Y's package as a new candidate, A decides", await w.decide("A", "core", y2, u), ok);
  w.configure("B");
  check("host redesignates B: B decides Y (pending)", await w.decide("B", "core", y, u), no);
  check("host redesignates B: B designates itself", await w.designate("B", y, "A", "B"), no);
  check("host redesignates B: B designates C", await w.designate("B", y, "A", "C"), ok);
  check("C before a second redesignation", await w.decide("C", "core", y, u), no);
  w.configure("C"); check("host redesignates C: C decides Y", await w.decide("C", "core", y, u), ok);
  const nr = await coreWorld("not-required");
  check("A recused 'not-required': A decides Y", await nr.w.decide("A", "core", nr.y, nr.u), no);
  nr.w.configure("B"); check("  one redesignation: B decides Y", await nr.w.decide("B", "core", nr.y, nr.u), ok);
  const ad = await coreWorld("admitted");
  check("Y already admitted, then A recused on X: A reassesses Y", await ad.w.reassess("A", ad.y), no);
  check("  A can still record a public-download denial for Y's scope", await ad.w.determine(ad.u, { result: "denied", previous: ad.u.access }), ok);
}

section("5. Bridge: X(package p, 'alpha') - G(package p, 'omega') - Z(package u, 'omega') - W(package u, 'psi'); A recused on X, collection 2");
async function bridge(mode, target = "Z") {
  const w = world(); const p = await w.intake("p", ["p1", "p2"]), u = await w.intake("u", ["u1", "u2"]); await w.setPolicy();
  const x = await w.add("sx", p, "alpha"), g = await w.add("sz", p, "omega"), z = await w.add("sy", u, "omega"), v = await w.add("sy", u, "psi");
  await w.must(w.recuse("A", x)); const pending = w.disclosePending("A");
  if (mode === "plain deferral on G") await w.must(w.decide("B", "deferred", g, p));
  if (mode.startsWith("deferral on G disclosing")) await w.must(w.decide("B", "deferred", g, p, pending));
  if (mode === "C designated on G") await w.must(w.designate("B", g, "A", "C"));
  if (mode === "C designated on X") await w.must(w.designate("B", x, "A", "C"));
  if (mode === "C designated on X, C declines G disclosing it") {
    await w.must(w.designate("B", x, "A", "C"));
    await w.must(w.decide("C", "declined", g, p, w.discloseDesignated("A", "C")));
  }
  if (mode.endsWith("then on Z")) console.log("NOTE repeat of A's entry on Z: " + await w.decide("B", "deferred", z, u, pending));
  return { w, y: target === "Z" ? z : v, g, u, p };
}
check("bridge G itself: A assesses", await (async () => { const b = await bridge("none"); return b.w.assess("A", b.g); })(), no);
const open = [T, T, T, T, T, T];
await matrix("Z, no record on G", () => bridge("none"), open);
await matrix("Z, plain deferral on G", () => bridge("plain deferral on G"), open);
await matrix("Z, C designated on X", () => bridge("C designated on X"), open);
await matrix("Z, deferral on G disclosing A's stored recusal", () => bridge("deferral on G disclosing"), [N, N, T, T, N, N]);
await matrix("Z, C designated on G", () => bridge("C designated on G"), [N, N, T, N, N, T]);
await matrix("Z, C designated on X, C declines G disclosing it", () => bridge("C designated on X, C declines G disclosing it"), [N, N, T, N, N, T]);
await matrix("W, disclosed on G only", () => bridge("deferral on G disclosing", "W"), open);
await matrix("W, disclosed on G then on Z", () => bridge("deferral on G disclosing then on Z", "W"), [N, N, T, T, N, N]);
{
  const { w, y, u } = await bridge("deferral on G disclosing");
  check("recovery on Z: B designates C there", await w.designate("B", y, "A", "C"), ok);
  check("  C decides Z", await w.decide("C", "core", y, u), ok);
  check("  A stays bound on Z", await w.assess("A", y), no);
  const y2 = await w.add("sy", u, "omega, resubmitted");
  check("recovery by a new candidate for Z's package with its own description: A assesses", await w.assess("A", y2), no);
  check("  (that one is one hop from Z, where C was designated; without that record:)", await (async () => {
    const b = await bridge("deferral on G disclosing"); return b.w.assess("A", await b.w.add("sy", b.u, "omega, resubmitted")); })(), ok);
}

section("6. Export and restore keep the bindings");
const opsOn = store => createAdmissionOperations({ store, clock: () => F.AT, authorizer: createAuthorizer(grants, {
  tesseraCore: { collectionId: core.collectionId, designatedAuthority: "A" }, collections: [{ collectionId: other.collectionId, curators: ["A", "B", "C", "D"] }] }) });
async function second(archive, w, y, u) { const s = createMemoryStore(); await restoreArchive(s, archive); w.ops = opsOn(s); return w.decide("B", "core", y, u); }
for (const [name, build, a, b] of [["RL-1 reverted", () => rl1("reverted"), no, no], ["RL-1 unwidened control", () => rl1("none"), ok, ok],
  ["bridge disclosed, Z", () => bridge("deferral on G disclosing"), no, no], ["bridge undisclosed control, Z", () => bridge("plain deferral on G"), ok, ok]]) {
  const { w, y, u } = await build(); const actor = { id: "exporter" }, grant = { id: "export", actorId: "exporter", recordTypes: "*", actions: ["archive.export"] };
  const e = await createArchiveService({ store: w.store, authorizer: createAuthorizer([grant]), clock: () => F.AT }).exportArchive(actor, grant);
  const copy = createMemoryStore(); await restoreArchive(copy, e.archive);
  w.ops = opsOn(copy);
  check(`${name}, restored: A assesses`, await w.assess("A", y), a);
  check(`${name}, restored: B declines`, await w.decide("B", "declined", y, u), b);
  if (b === ok) { w.prior.clear(); check(`${name}, second restore: B decides core (private coverage is not archived, F13/N7)`, await second(e.archive, w, y, u), "invalid-record"); }
}
console.log(`\nRESULT ${pass} pass, ${fail} fail (Node ${process.version})`);
process.exitCode = fail ? 1 : 0;
