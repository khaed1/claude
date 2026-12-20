import { describe, expect, it } from 'vitest';
import type { ContentSuccess, RepoSummary } from '../../data';
import type { CatalogFacts } from '../../model/catalog';
import type { ManifestState } from '../../model/registry';
import type { ModelsQuery, Network } from '../../ui';
import {
  activeChips, bestRemoval, cleared, facets, labelOf, matches, needsManifest, optionsOf, searchMatches, sortRows, toggleValue,
} from './filter';

function row(slug: string, relation: number, time: number | null, owner = '0x4b91078b2374c956a65f7af0999cae0a935e6821'): RepoSummary {
  return {
    repoId: '0x00',
    slug,
    repo: { relation, createdAt: 1n, owner } as unknown as RepoSummary['repo'],
    head: time === null ? null : ({ timestamp: BigInt(time), manifestCID: `cid-${slug}` } as unknown as RepoSummary['head']),
    baseSlug: null,
  };
}

function facts(over: Partial<CatalogFacts> & { networks?: Set<Network> }): CatalogFacts {
  return {
    networks: new Set<Network>(), formats: [], size: null, files: 1, task: null, license: '', mirror: null,
    taskTag: null, params: null, paramsText: null, minBytes: null, maxBytes: null, memoryGb: null,
    licenseKey: null, languages: [], tags: [],
    ...over,
  };
}

function ready(value: CatalogFacts, name = 'x'): ManifestState {
  return { status: 'ready', content: { manifest: { name } } as unknown as ContentSuccess, facts: value };
}

const GB = 1e9;
const base = row('e2e-test/demo-base', 0, 100);
const tune = row('e2e-test/demo-ft', 1, 300);
const smol = row('archive/huggingfacetb/smollm2-135m-instruct', 0, 200);
const qwen = row('labs/qwen-8b-gguf', 2, 150, '0x1111111111111111111111111111111111111111');
const empty = row('someone/empty', 0, null);
const rows = [base, tune, smol, qwen, empty];

const manifests = new Map<string, ManifestState>([
  ['cid-e2e-test/demo-base', ready(facts({
    networks: new Set(['bittorrent', 'filecoin', 'https']), formats: ['gguf'], minBytes: 1000, maxBytes: 1000, memoryGb: 0.1,
  }))],
  ['cid-e2e-test/demo-ft', { status: 'failed', message: 'bad' }],
  ['cid-archive/huggingfacetb/smollm2-135m-instruct', ready(facts({
    networks: new Set(['bittorrent', 'filecoin', 'https']), formats: ['safetensors'],
    mirror: { site: 'Hugging Face', name: 'HuggingFaceTB/SmolLM2-135M-Instruct' },
    taskTag: 'text-generation', task: 'Text generation', params: 135e6, paramsText: '135M',
    minBytes: 0.27 * GB, maxBytes: 0.27 * GB, memoryGb: 0.3, licenseKey: 'apache-2.0', languages: ['en'], tags: ['smol'],
  }))],
  ['cid-labs/qwen-8b-gguf', ready(facts({
    networks: new Set(['https', 'ipfs']), formats: ['gguf'],
    taskTag: 'text-generation', params: 8.2e9, paramsText: '8.2B',
    minBytes: 5 * GB, maxBytes: 16 * GB, memoryGb: 5.6, licenseKey: 'mit', languages: ['en', 'ar'], tags: ['chat'],
  }))],
]);

const names = (list: RepoSummary[]) => list.map(item => item.slug);
const filter = (query: ModelsQuery) => names(rows.filter(item => matches(item, manifests, query)));

describe('search', () => {
  const smolFacts = (manifests.get('cid-archive/huggingfacetb/smollm2-135m-instruct') as { facts: CatalogFacts }).facts;
  it('matches name, owner, task, tags, licence, language and format, every word', () => {
    expect(searchMatches(smol, smolFacts, 'SmolLM2-135M-Instruct')).toBe(true);
    expect(searchMatches(smol, smolFacts, 'huggingfacetb')).toBe(true);
    expect(searchMatches(smol, smolFacts, '0x4b91')).toBe(true);
    expect(searchMatches(smol, smolFacts, 'text generation')).toBe(true);
    expect(searchMatches(smol, smolFacts, 'smol apache')).toBe(true);
    expect(searchMatches(smol, smolFacts, 'English safetensors')).toBe(true);
    expect(searchMatches(smol, smolFacts, 'smol arabic')).toBe(false);
    expect(searchMatches(smol, null, '   ')).toBe(true);
  });

  it('searches loaded rows and the slug of rows still loading', () => {
    expect(filter({ q: 'DEMO' })).toEqual(['e2e-test/demo-base', 'e2e-test/demo-ft']);
    expect(filter({ q: 'arabic' })).toEqual(['labs/qwen-8b-gguf']);
    expect(filter({ q: 'nothing-like-this' })).toEqual([]);
  });
});

describe('filters', () => {
  it('needs manifests for every filter except the model tree', () => {
    expect(needsManifest({})).toBe(false);
    expect(needsManifest({ q: 'x', relation: ['BASE'] })).toBe(false);
    for (const query of [{ net: ['ipfs'] }, { format: ['gguf'] }, { task: ['x'] }, { mem: 8 }, { params: ['0-1'] },
      { license: ['mit'] }, { lang: ['en'] }, { copies: 3 }] as ModelsQuery[]) {
      expect(needsManifest(query)).toBe(true);
    }
  });

  it('matches everything with no filters, including rows without a commit', () => {
    expect(filter({})).toEqual(names(rows));
  });

  it('matches any selected value within a group and every group', () => {
    expect(filter({ relation: ['FINETUNE'] })).toEqual(['e2e-test/demo-ft']);
    expect(filter({ format: ['gguf', 'safetensors'] })).toHaveLength(3);
    expect(filter({ task: ['text-generation'], license: ['mit'] })).toEqual(['labs/qwen-8b-gguf']);
    expect(filter({ lang: ['ar', 'en'] })).toHaveLength(2);
    expect(filter({ params: ['0-1'] })).toEqual(['archive/huggingfacetb/smollm2-135m-instruct']);
    expect(filter({ params: ['7-15'] })).toEqual(['labs/qwen-8b-gguf']);
  });

  it('requires every selected network, and counts copies', () => {
    expect(filter({ net: ['filecoin'] })).toEqual(['e2e-test/demo-base', 'archive/huggingfacetb/smollm2-135m-instruct']);
    expect(filter({ net: ['filecoin', 'ipfs'] })).toEqual([]);
    expect(filter({ copies: 3 })).toEqual(['e2e-test/demo-base', 'archive/huggingfacetb/smollm2-135m-instruct']);
  });

  it('matches memory as "fits in"', () => {
    expect(filter({ mem: 8 })).toEqual(['e2e-test/demo-base', 'archive/huggingfacetb/smollm2-135m-instruct', 'labs/qwen-8b-gguf']);
    expect(filter({ mem: 80 })).toHaveLength(3);
  });

  it('never matches a manifest filter for rows that are loading, failed or empty', () => {
    expect(filter({ net: ['https'] })).not.toContain('e2e-test/demo-ft');
    expect(filter({ net: ['https'] })).not.toContain('someone/empty');
    expect(matches(base, new Map(), { format: ['gguf'] })).toBe(false);
    expect(matches(base, new Map(), {})).toBe(true);
  });

  it('toggles values, with one value for memory and copies', () => {
    expect(toggleValue({}, 'task', 'a')).toEqual({ task: ['a'] });
    expect(toggleValue({ task: ['a'] }, 'task', 'a')).toEqual({ task: undefined });
    expect(toggleValue({ mem: 8 }, 'mem', '16')).toEqual({ mem: 16 });
    expect(toggleValue({ mem: 16 }, 'mem', '16')).toEqual({ mem: undefined });
    expect(toggleValue({}, 'copies', '3')).toEqual({ copies: 3 });
  });
});

describe('facets', () => {
  it('counts each group against the other groups, and lists what exists over all rows', () => {
    const counts = facets(rows, manifests, { license: ['mit'] });
    // Licence counts ignore the licence filter itself.
    expect(counts.counts.license.get('apache-2.0')).toBe(1);
    expect(counts.counts.license.get('mit')).toBe(1);
    // Other groups are narrowed by it.
    expect(counts.counts.format.get('gguf')).toBe(1);
    expect(counts.counts.format.has('safetensors')).toBe(false);
    expect(counts.all.format.get('gguf')).toBe(2);
    expect(counts.all.relation.get('BASE')).toBe(3);
    expect(counts.all.relation.get('QUANTIZED')).toBe(1);
    expect(counts.all.params.get('0-1')).toBe(1);
    expect(counts.all.mem.get('8')).toBe(3);
    expect(counts.all.lang.get('en')).toBe(2);
    expect(counts.readable).toBe(4);
  });

  it('reports pending manifests', () => {
    const loading = new Map(manifests).set('cid-e2e-test/demo-ft', { status: 'loading' });
    expect(facets(rows, loading).pending).toBe(1);
  });

  it('offers only values that exist, plus selected ones, fixed groups in their own order', () => {
    const counts = facets(rows, manifests);
    expect(optionsOf('params', counts, {})).toEqual(['0-1', '7-15']);
    // Every model fits in 8 GB, so larger sizes are not offered unless selected.
    expect(optionsOf('mem', counts, {})).toEqual(['8']);
    expect(optionsOf('mem', counts, { mem: 48 })).toEqual(['8', '48']);
    const big = new Map(manifests).set('cid-e2e-test/demo-base', ready(facts({ memoryGb: 20 })));
    expect(optionsOf('mem', facets(rows, big), {})).toEqual(['8', '16', '24']);
    expect(optionsOf('relation', counts, {})).toEqual(['BASE', 'FINETUNE', 'QUANTIZED']);
    expect(optionsOf('format', counts, { format: ['onnx'] })).toEqual(['gguf', 'safetensors', 'onnx']);
    expect(optionsOf('net', counts, {})).toEqual(['bittorrent', 'filecoin', 'ipfs', 'https']);
    expect(optionsOf('copies', counts, {})).toEqual(['3']);
  });

  it('labels values in plain words', () => {
    expect(labelOf('task', 'text-generation')).toBe('Text generation');
    expect(labelOf('mem', '80')).toBe('80 GB+');
    expect(labelOf('params', '15-70')).toBe('15–70B');
    expect(labelOf('license', 'apache-2.0')).toBe('Apache-2.0');
    expect(labelOf('lang', 'ar')).toBe('Arabic');
    expect(labelOf('net', 'filecoin')).toBe('Kept on Filecoin');
    expect(labelOf('copies', '3')).toBe('On 3+ networks');
  });
});

describe('chips and empty state', () => {
  it('lists one chip per filter and removes just that one', () => {
    const query: ModelsQuery = { q: 'smol', task: ['text-generation'], mem: 16, relation: ['FINETUNE'], sort: 'name' };
    const chips = activeChips(query);
    expect(chips.map(chip => chip.label)).toEqual(['Search: smol', 'Text generation', 'Runs on 16 GB', 'Fine-tunes']);
    expect(chips[2].without).toEqual({ ...query, mem: undefined });
    expect(cleared(query)).toEqual({ sort: 'name' });
  });

  it('suggests the filter whose removal brings back the most models', () => {
    // Each removal brings back one model; the later filter wins the tie.
    const tie = bestRemoval(rows, manifests, { license: ['mit'], params: ['0-1'] });
    expect(tie?.chip.label).toBe('MIT');
    expect(tie?.count).toBe(1);
    const best = bestRemoval(rows, manifests, { mem: 8, params: ['70-'] });
    expect(best?.chip.label).toBe('70B+');
    expect(best?.count).toBe(3);
    expect(bestRemoval(rows, manifests, { q: 'zzz', license: ['zzz'] })).toBeNull();
  });
});

describe('sorting', () => {
  it('sorts by recent commit, name, copies and size, unknowns last', () => {
    expect(names(sortRows(rows, undefined))).toEqual([
      'e2e-test/demo-ft', 'archive/huggingfacetb/smollm2-135m-instruct', 'labs/qwen-8b-gguf', 'e2e-test/demo-base', 'someone/empty',
    ]);
    expect(names(sortRows(rows, 'name'))).toEqual([
      'archive/huggingfacetb/smollm2-135m-instruct', 'e2e-test/demo-base', 'e2e-test/demo-ft', 'labs/qwen-8b-gguf', 'someone/empty',
    ]);
    expect(names(sortRows(rows, 'copies', manifests))).toEqual([
      'archive/huggingfacetb/smollm2-135m-instruct', 'e2e-test/demo-base', 'labs/qwen-8b-gguf', 'e2e-test/demo-ft', 'someone/empty',
    ]);
    expect(names(sortRows(rows, 'largest', manifests)).slice(0, 3)).toEqual([
      'labs/qwen-8b-gguf', 'archive/huggingfacetb/smollm2-135m-instruct', 'e2e-test/demo-base',
    ]);
    expect(names(sortRows(rows, 'smallest', manifests))).toEqual([
      'e2e-test/demo-base', 'archive/huggingfacetb/smollm2-135m-instruct', 'labs/qwen-8b-gguf', 'e2e-test/demo-ft', 'someone/empty',
    ]);
    expect(names(rows)[0]).toBe('e2e-test/demo-base');
  });
});

describe('language labels', () => {
  it('names many-language models once and spells out codes it has no table entry for', async () => {
    const { labelOf: label, MULTILINGUAL } = await import('./filter');
    const { languageName } = await import('../../model/details');
    expect(label('lang', MULTILINGUAL)).toBe('Multilingual (10+ languages)');
    expect(languageName('is')).toBe('Icelandic');
    expect(languageName('zz-not-a-code')).toBe('zz-not-a-code');
  });
});
