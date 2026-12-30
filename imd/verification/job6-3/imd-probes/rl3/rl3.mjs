// Job 6.3 item rl-3. Usage, from a built checkout of the candidate:
//   node rl3.mjs . [memory|pglite] [built checkout of 1bf63b5, adds section U]
// Offline, synthetic data, fixed clock (F.AT). Public admission operations only.
// "want" is the behaviour the RL-3 claim and Contract 3 par. 33.3/40 call for, not what the code does.
import path from "node:path";
import { pathToFileURL } from "node:url";
const [rootArg = ".", backend = "memory", oldRoot] = process.argv.slice(2);
async function lib(root) {
  const load = p => import(pathToFileURL(path.resolve(root, p)).href);
  return Object.assign({ F: await load("test/support/admission/fixtures.mjs") }, ...await Promise.all(["admission/intake",
    "intake/identity", "intake/projection", "intake/publication", "persistence/admission-operations", "persistence/authz",
    "persistence/export", "persistence/intake-state", "persistence/jcs", "persistence/memory-store"].map(m => load(`dist/${m}.js`))));
}
const cur = await lib(rootArg);
const closers = [];
const openStore = (L, kind = backend) => kind === "pglite" ? L.F.openPgliteStore({ after: f => closers.push(f) }) : L.createMemoryStore();

let pass = 0; const failed = [];
function check(label, got, want) {
  const g = typeof got === "object" ? got.code : got, fx = typeof got === "object" ? ` [${got.effect}]` : "";
  if (g === want) pass++; else failed.push(label);
  console.log(`${g === want ? "PASS" : "FAIL"} ${label}: want ${want}, got ${g}${fx}`);
}
const section = s => console.log("\n== " + s);
const PENDING = { kind: "pending" }, NOTREQ = { kind: "not-required", reason: "Charter names a successor." };
const to = actorId => ({ kind: "designated", actorId, process: "Charter." });
const STAFF = ["A", "B", "C", "D"];

// n = 2: community collection, curators A-D. n = 1: Tessera Core, one designated authority (setHost).
async function world({ n = 2, L = cur, store, serial = 1 } = {}) {
  const { F } = L, w = { L, runs: {}, prior: new Map() }, col = F.id("collection", n), grants = [], H = {};
  store ??= await openStore(L); w.store = store;
  for (const who of [...STAFF, "s"]) for (const action of ["admission.submit", "admission.decide", "access.determine"]) {
    if (who === "s" && action !== "admission.submit") continue;
    const grant = { id: `${who}-${action}`, actorId: who, actions: [action], recordTypes: "*", collectionId: col };
    grants.push(grant); H[who + action.split(".")[1]] = { actor: { id: who }, grant };
  }
  const collection = { number: n, collectionId: col, curator: "A", submit: H.ssubmit, decide: H.Adecide, determine: H.Adetermine };
  w.use = s => { w.store = store = s; w.setHost(w.host ?? "A"); };
  w.setHost = host => { w.host = host; w.ops = L.createAdmissionOperations({ store, clock: () => F.AT, authorizer: L.createAuthorizer(grants, {
    tesseraCore: { collectionId: F.id("collection", 1), designatedAuthority: host },
    collections: [{ collectionId: F.id("collection", 2), curators: STAFF }] }) }); };
  w.use(store);
  const rows = () => store.read(async r => { const c = await r.counts(); return [c.revisions, c.operations, c.events]; });
  const run = async f => { const b = await rows(), r = await f(), a = await rows();
    return { code: r.status === "failed" || r.error ? r.error.code : r.status,
      effect: `r${b[0]}>${a[0]} o${b[1]}>${a[1]} e${b[2]}>${a[2]}` }; };
  const call = (m, h, record) => run(() => w.ops[m](h.actor, h.grant, { operationRef: w.ref = "op-" + ++serial, record }));
  w.must = async p => { const r = await p; if (r.code !== "succeeded") throw new Error("setup: " + JSON.stringify(r)); return r; };
  const by = h => ({ actorId: h.actor.id, capabilityId: h.grant.id, action: h.grant.actions[0], basis: "Collection charter." });
  // An accepted intake whose files are [content seed, byte size].
  w.intake = async (name, files) => {
    const actor = { id: "inspector" }, grant = { id: "inspect", actorId: "inspector", recordTypes: "*", actions: ["intake.run", "intake.release"] };
    const request = { path: "inputs", scannerVersion: "scanner-1", policyDigest: L.canonicalDigest("policy") }, operationRef = "intake-" + name;
    const projection = L.projectIntake({ ...request, operationRef, timestamp: F.AT, outcome: "observed", files: files.map(([seed, size], i) =>
      ({ path: `${name}-${i}.bin`, size, sha256: L.canonicalDigest(seed), findings: [], incomplete: false })) }, { maxRecordBytes: 2400 });
    const [, first, disposition] = projection.publicRecords;
    const requestDigest = L.intakeRequestDigest(L.canonicalIntakeRequest("intake.run", { actorId: actor.id, capabilityId: grant.id }, request));
    const lease = await store.transact(async tx => { await L.claimIntake(tx, { operationRef, requestDigest, at: F.AT });
      return L.claimIntake.lease.acquire(tx, { operationRef, requestDigest, at: F.AT, owner: "w" }); });
    const r = await L.createIntakePublication({ store, authorizer: L.createAuthorizer([grant]), clock: () => F.AT })
      .publish(actor, grant, { ...request, operationRef, projection, owner: "w", fence: lease.lease.fence });
    if (r.status !== "succeeded") throw new Error(JSON.stringify(r));
    // CC-4 (candidate only): Core decisions cite a published completeness assessment.
    const completeness = F.publishCompleteness ? await F.publishCompleteness(store, operationRef, first) : undefined;
    const facts = await store.transact(tx => L.readAdmissionIntake(tx, disposition.revisionId));
    return w.runs[name] = { completeness, parts: [first, ...(projection.continuations ?? [])], facts,
      intake: { intakeId: facts.intakeId, intakeRevisionId: facts.intakeRevisionId } };
  };
  w.setPolicy = async () => { w.policy = F.policy({ collection, serial: ++serial }); await w.must(call("publishPolicy", H.Adecide, w.policy)); };
  w.submit = async (who, runName, description) => {
    const c = F.candidate({ collection, serial: ++serial, run: w.runs[runName] },
      { subject: { kind: "unresolved", description }, submittedBy: by(H[who + "submit"]) });
    w.runOf.set(c.candidateId, w.runs[runName]);
    return { c, r: await call("submit", H[who + "submit"], c) };
  };
  w.runOf = new Map();
  w.publish = (who, ref = w.ref) => run(() => w.ops.publishHeld(H[who + "decide"].actor, H[who + "decide"].grant, { operationRef: ref, collectionId: col }));
  w.add = async (runName, description, who = "s", publisher = "D") => { const { c, r } = await w.submit(who, runName, description);
    if (r.code === "received") await w.must(w.publish(publisher)); else await w.must(r); return c; };
  w.entry = (actorId, replacement) => ({ actorId, conflict: "Publisher employee.", scope: "This model.", replacement });
  w.review = (who, c, ...entries) => call("review", H[who + "decide"], F.review({ collection, serial: ++serial, policy: w.policy, candidate: c },
    { assessments: [], reviewers: [{ actorId: "panel" }], recordedBy: { actorId: who, basis: "Collection charter." }, recusals: entries.map(e => w.entry(...e)) }));
  w.assess = (who, c) => call("assess", H[who + "decide"], F.assessment({ collection, serial: ++serial, policy: w.policy, candidate: c },
    { assessedBy: { actorId: who, basis: "Collection charter." } }));
  w.determine = async c => { const k = w.runOf.get(c.candidateId); if (k.access) return;
    const d = F.determination({ collection, serial: ++serial, run: k }); await w.must(call("determine", H.Adetermine, d)); k.access = d; };
  w.decide = async (who, outcome, c, ...entries) => {
    const k = w.runOf.get(c.candidateId); if (outcome === "core") await w.determine(c);
    const d = F.decisionSet(outcome, { collection, serial: ++serial, policy: w.policy, candidate: c, run: k, determination: k.access, prior: w.prior.get(c.candidateId) }).decision;
    const r = await call("decide", H[who + "decide"], { ...d, recusals: entries.map(e => w.entry(...e)), authority: by(H[who + "decide"]) });
    if (r.code === "succeeded") w.prior.set(c.candidateId, d); return r;
  };
  w.exported = async () => { const actor = { id: "exporter" }, grant = { id: "export", actorId: "exporter", recordTypes: "*", actions: ["archive.export"] };
    return (await L.createArchiveService({ store, authorizer: L.createAuthorizer([grant]), clock: () => F.AT }).exportArchive(actor, grant)).archive; };
  w.restore = async () => { const a = await w.exported(), copy = await openStore(L); await L.restoreArchive(copy, a); w.use(copy); };
  return w;
}

// X(p,'alpha') - G(p,'omega') - Z(u,'omega') - W(u,'psi'); A recuses on X, replacement pending.
async function chain(options) {
  const w = await world(options), pub = options?.n === 1 ? "A" : "D";
  await w.intake("p", [["p1", 100], ["p2", 100]]); await w.intake("u", [["u1", 100], ["u2", 100]]); await w.setPolicy();
  for (const [k, r, d] of [["X", "p", "alpha"], ["G", "p", "omega"], ["Z", "u", "omega"], ["W", "u", "psi"]]) w[k] = await w.add(r, d, "s", pub);
  if (options?.n === 1) await w.determine(w.Z);
  await w.must(w.review("A", w.X, ["A", PENDING])); return w;
}
const S = "succeeded", N = "denied";

section("P. Ported from recusal-limits par. 5-6 (want = the claim's remedy, i.e. Z and W open)");
const modes = { "P0 no record on G (control)": async () => {}, "P1 plain deferral on G (control)": w => w.must(w.decide("B", "deferred", w.G)),
  "P2 deferral on G disclosing A pending": w => w.must(w.decide("B", "deferred", w.G, ["A", PENDING])),
  "P3 review on G disclosing A pending": w => w.must(w.review("B", w.G, ["A", PENDING])),
  "P4 C designated on G": w => w.must(w.review("B", w.G, ["A", to("C")])),
  "P5 C designated on X (control)": w => w.must(w.review("B", w.X, ["A", to("C")])),
  "P6 C designated on X, C declines G disclosing it": async w => { await w.must(w.review("B", w.X, ["A", to("C")])); await w.must(w.decide("C", "declined", w.G, ["A", to("C")])); } };
for (const [name, act] of Object.entries(modes)) for (const restored of name[1] === "0" ? [false] : [false, true]) {
  const w = await chain(); await act(w); if (restored) await w.restore(); const at = name + (restored ? ", restored" : "");
  check(`${at}: A assesses G`, await w.assess("A", w.G), N);
  check(`${at}: A assesses Z`, await w.assess("A", w.Z), S);
  check(`${at}: A assesses W`, await w.assess("A", w.W), S);
  check(`${at}: B ${restored ? "declines" : "admits"} Z`, await w.decide("B", restored ? "declined" : "core", w.Z), S);
}
{
  const w = await chain(); await w.must(w.decide("B", "deferred", w.G, ["A", PENDING]));
  check("P7 repeat A's entry on Z by review", await w.review("B", w.Z, ["A", PENDING]), N);
  check("P7 repeat A's entry on Z by deferral", await w.decide("B", "deferred", w.Z, ["A", PENDING]), N);
  check("P7 designate C on Z", await w.review("B", w.Z, ["A", to("C")]), N);
  check("P7 B admits W", await w.decide("B", "core", w.W), S);
  const { r } = await w.submit("s", "u", "omega"); check("P8 new submission related to G and Z is held", r, "received");
  check("P8 A publishes it", await w.publish("A"), S);
}
{
  const w = await chain({ n: 1 }); w.setHost("B"); await w.must(w.decide("B", "deferred", w.G, ["A", PENDING]));
  check("P9 Tessera Core, B designated by host and disclosed on G: B admits Z", await w.decide("B", "core", w.Z), S);
  w.setHost("A"); check("P9 host redesignates A: A assesses W", await w.assess("A", w.W), S);
  check("P9 A assesses G", await w.assess("A", w.G), N);
}

section("K. Known-good controls: the recusal itself is not weakened");
{
  const w = await chain(); await w.must(w.review("B", w.G, ["A", to("C")]));
  check("K1 A assesses X", await w.assess("A", w.X), N);
  check("K1 B admits G (reserved to C)", await w.decide("B", "core", w.G), N);
  check("K1 C admits G", await w.decide("C", "core", w.G), S);
  check("K1 B admits X", await w.decide("B", "core", w.X), N);
  check("K2 A records its OWN recusal on Z", await w.review("A", w.Z, ["A", PENDING]), S);
  check("K2 then A assesses W", await w.assess("A", w.W), N);
  check("K2 B admits W", await w.decide("B", "core", w.W), N);
}
section("Q. Boundary: Z shares 100/200 or 99/200 of X's bytes; G carries B's disclosure and shares Z's description");
for (const [size, bound] of [[100, true], [99, false]]) {
  const w = await world(); await w.intake("p", [["edge", size], ["rest", 200 - size]]);
  await w.intake("z", [["edge", size], ["z", 300]]); await w.setPolicy();
  const X = await w.add("p", "alpha"), G = await w.add("p", "omega"), Z = await w.add("z", "omega");
  await w.must(w.review("A", X, ["A", PENDING])); await w.must(w.review("B", G, ["A", PENDING]));
  check(`Q ${size}/200: A assesses Z`, await w.assess("A", Z), bound ? N : S);
  check(`Q ${size}/200: B admits Z`, await w.decide("B", "core", Z), bound ? N : S);
}

section("R1. Replacement state two hops from its source, fail-open: X1 'not-required', X2 pending; T related to X2 only; G to X1 and T");
// T(u,'t'), X1(p,'x1'), X2(q,'t'), G(u,'x1') submitted by curator B itself.
async function r1(act, restored, n = 2) {
  const w = await world({ n }), pub = n === 1 ? "A" : "D";
  for (const k of ["p", "q", "u"]) await w.intake(k, [[k + "1", 100], [k + "2", 100]]); await w.setPolicy();
  const X1 = await w.add("p", "x1", "s", pub), X2 = await w.add("q", "t", "s", pub), T = await w.add("u", "t", "s", pub); await w.determine(T);
  await w.must(w.review("A", X1, ["A", NOTREQ])); await w.must(w.review("A", X2, ["A", PENDING]));
  if (n === 1) w.setHost("B");
  const G = act === "none" ? null : await w.add("u", "x1", "B");
  if (act === "plain") await w.must(w.review("B", G));
  if (act === "disclose on X1") await w.must(w.review("B", X1, ["A", NOTREQ]));
  if (act === "disclose on G") await w.must(w.review("B", G, ["A", NOTREQ]));
  if (act === "self on T") return { r: await w.review("B", T, ["A", to("B")]) };
  if (act === "lift on T") return { r: await w.review("B", T, ["A", NOTREQ]) };
  if (restored) await w.restore(); return { w, T };
}
check("R1a control, B designates itself on T", (await r1("self on T")).r, N);
check("R1b control, B restates A as not-required on T", (await r1("lift on T")).r, N);
for (const act of ["none", "plain", "disclose on X1", "disclose on G"]) {
  const { w, T } = await r1(act); check(`R1 ${act}: A assesses T`, await w.assess("A", T), N);
  check(`R1 ${act}: B admits T with no replacement designated`, await w.decide("B", "core", T), N);
}
{ const { w, T } = await r1("disclose on G", true); check("R1 disclose on G, restored: B declines T", await w.decide("B", "declined", T), N); }
for (const act of ["plain", "disclose on G"]) { const { w, T } = await r1(act, false, 1);
  check(`R1 Tessera Core, host names B, ${act}: B admits T`, await w.decide("B", "core", T), N); }

section("R2. Same path, fail-closed: X1 pending, X2 'not-required'");
for (const disclose of [false, true]) {
  const w = await world(); for (const k of ["p", "q", "u"]) await w.intake(k, [[k + "1", 100], [k + "2", 100]]); await w.setPolicy();
  const X1 = await w.add("p", "x1"), X2 = await w.add("q", "t"), T = await w.add("u", "t"), G = await w.add("u", "x1");
  await w.must(w.review("A", X1, ["A", PENDING])); await w.must(w.review("A", X2, ["A", NOTREQ]));
  await w.must(disclose ? w.review("B", G, ["A", PENDING]) : w.review("B", G));
  check(`R2 ${disclose ? "B discloses A pending on G" : "plain review on G (control)"}: C admits T`, await w.decide("C", "core", T), S);
  if (disclose) { await w.must(w.review("B", T, ["A", to("C")])); check("R2 recovery, B designates C on T: C admits T", await w.decide("C", "core", T), S); }
}

section("R3. One source, one-way overlap: X(a) G(a,b) T(a,b,c); G reaches T, T does not reach G. C designated on T, then an act on G");
for (const [name, entry] of [["plain review (control)", null], ["B discloses A pending", PENDING], ["B designates D", to("D")]]) {
  const w = await world(); await w.intake("a", [["a", 100]]); await w.intake("g", [["a", 100], ["b", 100]]);
  await w.intake("t", [["a", 100], ["b", 100], ["c", 300]]); await w.setPolicy();
  const X = await w.add("a", "x"), G = await w.add("g", "g"), T = await w.add("t", "t");
  await w.must(w.review("A", X, ["A", PENDING])); await w.must(w.review("B", T, ["A", to("C")]));
  await w.must(entry ? w.review("B", G, ["A", entry]) : w.review("B", G));
  check(`R3 ${name} on G: C, designated on T, admits T`, await w.decide("C", "core", T), S);
}

if (oldRoot) {
  section("U. 1bf63b5 stores with B's disclosure on G, without and with B's repeat on Z, restored and read by the candidate");
  const old = await lib(oldRoot), { readAdmissionCurrent } = await import(pathToFileURL(path.resolve(rootArg, "dist/admission/current.js")).href);
  for (const repeat of [false, true]) {
    const w = await chain({ L: old, store: old.createMemoryStore() }), at = repeat ? "U2 repeat on Z" : "U1 no repeat";
    await w.must(w.decide("B", "deferred", w.G, ["A", PENDING])); if (repeat) await w.must(w.review("B", w.Z, ["A", PENDING]));
    try { await cur.restoreArchive(cur.createMemoryStore(), await w.exported()); check(at + ": candidate restores the export", "restored", "restored"); }
    catch (e) { check(at + ": candidate restores the export", e.code, "restored"); }
    const state = await w.store.read(r => readAdmissionCurrent(r, cur.F.AT));
    for (const [k, want] of [["G", "A"], ["Z", ""], ["W", ""]]) check(`${at}: actors the candidate reads as recused on ${k}`,
      [...new Set(state.recusalsFor(w[k].collectionId, w[k].candidateId).map(x => x.actorId))].join(), want);
  }
}
for (const f of closers) await f();
console.log(`\nRESULT ${backend}: ${pass} as wanted, ${failed.length} not (Node ${process.version})`);
for (const f of failed) console.log("  NOT AS WANTED " + f);
