import { describe, expect, it } from 'vitest';
import type { ContentSuccess, RepoSummary } from '../../data';
import type { ManifestFacts } from '../../model/present';
import type { ManifestState } from '../../model/registry';
import type { Network } from '../../ui';
import { facets, matches, needsManifest, sortRows } from './filter';

function row(slug: string, relation: number, time: number | null, cid = `cid-${slug}`): RepoSummary {
  return {
    repoId: '0x00',
    slug,
    repo: { relation, createdAt: 1n } as unknown as RepoSummary['repo'],
    head: time === null ? null : ({ timestamp: BigInt(time), manifestCID: cid } as unknown as RepoSummary['head']),
    baseSlug: null,
  };
}

function ready(networks: Network[], formats: string[], name = 'x', mirror: string | null = null): ManifestState {
  const facts: ManifestFacts = {
    networks: new Set(networks), formats, size: null, files: 1, task: null, license: '',
    mirror: mirror ? { site: 'Hugging Face', name: mirror } : null,
  };
  return { status: 'ready', content: { manifest: { name } } as unknown as ContentSuccess, facts };
}

const base = row('e2e-test/demo-base', 0, 100);
const tune = row('e2e-test/demo-ft', 1, 300);
const smol = row('archive/huggingfacetb/smollm2-135m-instruct', 0, 200);
const empty = row('someone/empty', 0, null);
const rows = [base, tune, smol, empty];

const manifests = new Map<string, ManifestState>([
  ['cid-e2e-test/demo-base', ready(['bittorrent', 'filecoin', 'https'], ['gguf'])],
  ['cid-e2e-test/demo-ft', { status: 'failed', message: 'bad' }],
  ['cid-archive/huggingfacetb/smollm2-135m-instruct',
    ready(['bittorrent', 'filecoin', 'https'], ['safetensors'], 'SmolLM2', 'HuggingFaceTB/SmolLM2-135M-Instruct')],
]);

const names = (list: RepoSummary[]) => list.map(item => item.slug);
const filter = (query: Parameters<typeof matches>[2]) => names(rows.filter(item => matches(item, manifests, query)));

describe('models list filters', () => {
  it('needs manifests only for availability and format filters', () => {
    expect(needsManifest({})).toBe(false);
    expect(needsManifest({ q: 'x', relation: ['BASE'] })).toBe(false);
    expect(needsManifest({ net: ['ipfs'] })).toBe(true);
    expect(needsManifest({ format: ['gguf'] })).toBe(true);
  });

  it('matches everything with no filters, including rows without a commit', () => {
    expect(filter({})).toEqual(names(rows));
  });

  it('matches names case-insensitively against the slug and the mirrored name', () => {
    expect(filter({ q: 'DEMO' })).toEqual(['e2e-test/demo-base', 'e2e-test/demo-ft']);
    expect(filter({ q: 'SmolLM2-135M-Instruct' })).toEqual(['archive/huggingfacetb/smollm2-135m-instruct']);
    expect(filter({ q: '   ' })).toEqual(names(rows));
    expect(filter({ q: 'nothing-like-this' })).toEqual([]);
  });

  it('matches any selected relation', () => {
    expect(filter({ relation: ['FINETUNE'] })).toEqual(['e2e-test/demo-ft']);
    expect(filter({ relation: ['BASE', 'FINETUNE'] })).toEqual(names(rows));
    expect(filter({ relation: ['MERGE'] })).toEqual([]);
  });

  it('requires every selected network and leaves out unchecked manifests', () => {
    expect(filter({ net: ['filecoin'] })).toEqual(['e2e-test/demo-base', 'archive/huggingfacetb/smollm2-135m-instruct']);
    expect(filter({ net: ['filecoin', 'arweave'] })).toEqual([]);
    // demo-ft failed its check and someone/empty has no commit: neither matches.
    expect(filter({ net: ['https'] })).not.toContain('e2e-test/demo-ft');
    expect(filter({ net: ['https'] })).not.toContain('someone/empty');
  });

  it('matches any selected format', () => {
    expect(filter({ format: ['gguf'] })).toEqual(['e2e-test/demo-base']);
    expect(filter({ format: ['gguf', 'safetensors'] })).toHaveLength(2);
  });

  it('treats a manifest that has not loaded yet as not matching', () => {
    expect(matches(base, new Map(), { format: ['gguf'] })).toBe(false);
    expect(matches(base, new Map(), {})).toBe(true);
  });

  it('sorts by most recent commit, empty repositories last, or by name', () => {
    expect(names(sortRows(rows, undefined))).toEqual([
      'e2e-test/demo-ft', 'archive/huggingfacetb/smollm2-135m-instruct', 'e2e-test/demo-base', 'someone/empty',
    ]);
    expect(names(sortRows(rows, 'name'))).toEqual([
      'archive/huggingfacetb/smollm2-135m-instruct', 'e2e-test/demo-base', 'e2e-test/demo-ft', 'someone/empty',
    ]);
    expect(names(rows)[0]).toBe('e2e-test/demo-base');
  });

  it('counts facets over all rows and reports pending manifests', () => {
    const loading = new Map(manifests).set('cid-e2e-test/demo-ft', { status: 'loading' });
    const counts = facets(rows, loading);
    expect(counts.relation.get('BASE')).toBe(3);
    expect(counts.relation.get('FINETUNE')).toBe(1);
    expect(counts.net.get('filecoin')).toBe(2);
    expect(counts.net.has('arweave')).toBe(false);
    expect(counts.format.get('gguf')).toBe(1);
    expect(counts.format.get('safetensors')).toBe(1);
    expect(counts.pending).toBe(1);
  });
});
