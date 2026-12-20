import { describe, expect, it } from 'vitest';
import type { ContentSuccess } from '../content';
import type { Manifest, ManifestBuild } from '../manifest';
import { catalogFactsOf, filterKey, fitsMemory, memoryEstimate, paramRangeOf } from './catalog';
import { paramCount, paramsFromName } from './details';

const hardware = { minRamGb: null, minVramGb: null, accelerators: [], notes: '' };
const GIB = 1024 ** 3;

function build(over: Partial<ManifestBuild>): ManifestBuild {
  return { id: 'main', format: 'safetensors', sizeBytes: 1000, sha256: 'a'.repeat(64), shards: [], ...over };
}

function content(manifest: Partial<Manifest>, readme: string | null): ContentSuccess {
  return {
    ok: true, identifier: { kind: 'ipfs', id: 'x' }, retrieval: 'gateway', verification: 'verified',
    manifest: { schema: 'modelhub.manifest/1', name: 'm', license: 'NOASSERTION', links: [], hardware, builds: [], ...manifest } as Manifest,
    readme: readme === null ? { status: 'absent' } : { status: 'verified', text: readme },
  } as ContentSuccess;
}

describe('memory estimate', () => {
  it('takes the smallest build plus 20%, in GB of 2^30 bytes', () => {
    const manifest = { builds: [build({ sizeBytes: 10 * GIB }), build({ sizeBytes: 5 * GIB })], hardware };
    expect(memoryEstimate(manifest)).toBeCloseTo(6);
    expect(memoryEstimate({ builds: [build({ sizeBytes: 0 })], hardware })).toBeNull();
  });

  it('uses a stated minimum before the estimate, the smaller of VRAM and RAM', () => {
    const builds = [build({ sizeBytes: 30 * GIB })];
    expect(memoryEstimate({ builds, hardware: { ...hardware, minRamGb: 32, minVramGb: 24 } })).toBe(24);
    expect(memoryEstimate({ builds, hardware: { ...hardware, minRamGb: 12 } })).toBe(12);
  });

  it('fits memory sizes, 80 standing for 80 GB or more', () => {
    expect(fitsMemory(7.9, 8)).toBe(true);
    expect(fitsMemory(8, 8)).toBe(true);
    expect(fitsMemory(8.1, 8)).toBe(false);
    expect(fitsMemory(8.1, 16)).toBe(true);
    expect(fitsMemory(200, 48)).toBe(false);
    expect(fitsMemory(200, 80)).toBe(true);
    expect(fitsMemory(null, 80)).toBe(false);
  });
});

describe('parameter ranges', () => {
  it('reads counts and puts them in ranges, lower bound inclusive', () => {
    expect(paramCount('2.5M')).toBe(2_500_000);
    expect(paramCount('8.2b')).toBe(8.2e9);
    expect(paramCount('lots')).toBeNull();
    expect(paramRangeOf(135e6)).toBe('0-1');
    expect(paramRangeOf(1e9)).toBe('1-7');
    expect(paramRangeOf(6.99e9)).toBe('1-7');
    expect(paramRangeOf(7e9)).toBe('7-15');
    expect(paramRangeOf(15e9)).toBe('15-70');
    expect(paramRangeOf(70e9)).toBe('70-');
    expect(paramRangeOf(405e9)).toBe('70-');
    expect(paramRangeOf(null)).toBeNull();
    expect(paramRangeOf(0)).toBeNull();
  });

  it('reads a count written in a model name as its own part', () => {
    expect(paramsFromName('SmolLM2-135M-Instruct')).toBe('135M');
    expect(paramsFromName('HuggingFaceTB/SmolLM2-1.7B')).toBe('1.7B');
    expect(paramsFromName('Qwen2.5-Coder-7B-Instruct')).toBe('7B');
    expect(paramsFromName('Llama-3.1-8B')).toBe('8B');
    expect(paramsFromName('mobilenetv3_small_100')).toBeNull();
    expect(paramsFromName('model-8bit')).toBeNull();
    expect(paramsFromName('mix-7B-and-13B')).toBeNull();
    expect(paramsFromName(null)).toBeNull();
  });
});

describe('catalog facts', () => {
  const README = `---
license: apache-2.0
language:
- en
- AR
- zh_CN
pipeline_tag: text-generation
tags:
- Chat
- tiny
---
# Model

Params (M): 2.5
`;

  it('collects task, parameters, sizes, licence, languages and tags from the files', () => {
    const facts = catalogFactsOf(content({
      name: 'demo-9B', license: 'Apache-2.0',
      builds: [build({ format: 'GGUF', sizeBytes: 2 * GIB }), build({ sizeBytes: 4 * GIB })],
    }, README));
    expect(facts.taskTag).toBe('text-generation');
    expect(facts.task).toBe('Text generation');
    // The README's statement wins over the name.
    expect(facts.paramsText).toBe('2.5M');
    expect(facts.params).toBe(2.5e6);
    expect(facts.minBytes).toBe(2 * GIB);
    expect(facts.maxBytes).toBe(4 * GIB);
    expect(facts.memoryGb).toBeCloseTo(2.4);
    expect(facts.licenseKey).toBe('apache-2.0');
    expect(facts.languages).toEqual(['en', 'ar', 'zh-cn']);
    expect(facts.tags).toEqual(['chat', 'tiny']);
    expect(facts.formats).toEqual(['gguf', 'safetensors']);
  });

  it('falls back to the name for parameters and to front matter for the licence', () => {
    const facts = catalogFactsOf(content({ name: 'tiny-135M', builds: [build({})] }, '---\nlicense: MIT\n---\n# x\n'));
    expect(facts.paramsText).toBe('135M');
    expect(facts.licenseKey).toBe('mit');
    const none = catalogFactsOf(content({ name: 'x', builds: [] }, null));
    expect(none).toMatchObject({ taskTag: null, params: null, licenseKey: null, languages: [], tags: [], memoryGb: null, minBytes: null });
  });

  it('makes filter keys safe for the address', () => {
    expect(filterKey('Apache 2.0')).toBe('apache-2.0');
    expect(filterKey('--x')).toBe('x');
    expect(filterKey('  ')).toBeNull();
    expect(filterKey(null)).toBeNull();
  });
});
