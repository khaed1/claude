import { F } from './lib.mjs';
/** Two models, one source and one version that belongs to model `versionModel`. */
export function records(versionModel) {
  const base = { schemaVersion: '1' };
  const model = n => ({ ...base, recordType: 'model', modelId: F.id('model', n), revisionId: F.rev(500 + n), name: `Model ${n}` });
  const list = [model(1), model(2),
    { ...base, recordType: 'model-version', modelVersionId: F.id('model-version', 9), revisionId: F.rev(509), modelId: F.id('model', versionModel) }];
  return { operationRef: 'identity', type: 'records.create', records: list,
    expectedHeads: { [F.id('model', 1)]: null, [F.id('model', 2)]: null, [F.id('model-version', 9)]: null } };
}
