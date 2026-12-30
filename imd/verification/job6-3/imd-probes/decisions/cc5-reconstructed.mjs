import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const root = resolve(process.argv[2]);
const load = p => import(pathToFileURL(resolve(root, p)));
const F = await load('test/support/admission/fixtures.mjs');
const { createAdmissionCuration } = await load('dist/persistence/admission-curation.js');
const { createAdmissionOperations } = await load('dist/persistence/admission-operations.js');
const { createArchiveService, restoreArchive } = await load('dist/persistence/export.js');
const { createAuthorizer } = await load('dist/persistence/authz.js');
const pg = process.env.CC5_BACKEND === 'pglite';
const store = await (pg ? F.openPgliteStore : F.openMemory)({ after() {} });
try {
  const c = F.collections();
  const opts = { store, authorizer: c.authorizer, clock: () => F.AT };
  const surface = F.curatorPublishes(createAdmissionCuration(opts), opts, c.core.decide, c.other.decide);
  const ops = createAdmissionOperations(opts);
  const candidate = F.candidate({ serial: 2, withoutIntake: true });
  const p1 = F.policy({ serial: 1 });
  const a1 = F.assessment({ serial: 2, candidate, policy: p1 });
  const p2 = F.policy({ serial: 3 }, { policyId: p1.policyId, revisionId: F.rev(70),
    previousRevisionId: p1.revisionId, revisionReason: 'Revised wording, same public version label.', policyVersion: p1.policyVersion });
  const invoke = (name, handle, record, ref) => (name === 'decide' ? ops.decide : surface[name])(
    handle.actor, handle.grant, { operationRef: ref, record });
  const ok = async result => { assert.equal(result.status, 'succeeded', JSON.stringify(result)); return result; };
  await ok(await invoke('submit', c.core.submit, candidate, 'cc5-submit'));
  await ok(await invoke('publishPolicy', c.core.decide, p1, 'cc5-policy-old'));
  await ok(await invoke('assess', c.core.decide, a1, 'cc5-assess-old'));
  await ok(await invoke('publishPolicy', c.core.decide, p2, 'cc5-policy-new'));
  const later = F.decisionSet('registry', { serial: 4, candidate, policy: p2 }).decision;
  later.assessments = [{ admissionAssessmentId: a1.admissionAssessmentId,
    admissionAssessmentRevisionId: a1.revisionId }];
  await ok(await invoke('decide', c.core.decide, later, 'cc5-later-decision'));
  assert.equal(p1.policyVersion, p2.policyVersion);
  assert.notEqual(p1.revisionId, p2.revisionId);
  assert.equal(later.policy.policyRevisionId, p2.revisionId);
  assert.equal(later.assessments[0].admissionAssessmentRevisionId, a1.revisionId);
  const actor = { id: 'backup' };
  const grant = { id: 'backup', actorId: actor.id, recordTypes: '*', actions: ['archive.export', 'archive.import'] };
  const exported = await createArchiveService({ store, authorizer: createAuthorizer([grant]), clock: () => F.AT })
    .exportArchive(actor, grant);
  assert.equal(exported.status, 'succeeded');
  const copy = F.openMemory({ after() {} });
  await restoreArchive(copy, exported.archive);
  const restored = await copy.read(r => r.revision(later.revisionId));
  const restoredAdvice = await copy.read(r => r.revision(a1.revisionId));
  assert.deepEqual(restored.record.policy, later.policy);
  assert.deepEqual(restored.record.assessments, later.assessments);
  assert.equal(restoredAdvice.record.policy.policyRevisionId, p1.revisionId);
  console.log(`CC5 ${pg ? 'PGlite' : 'memory'}: live=succeeded label=${p1.policyVersion}/${p2.policyVersion} distinctPolicyRevisions=true decisionPin=${later.policy.policyRevisionId} advicePin=${a1.revisionId} advicePolicyPin=${p1.revisionId} restore=exact`);
} finally { await store.close?.(); }
