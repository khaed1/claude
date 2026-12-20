import { describe, expect, it } from 'vitest';
import type { Manifest, ManifestBuild } from '../manifest';
import {
  buildHint, buildLabels, factChips, frontMatterList, languagesOf, paramsOf, pullCommand, purposeOf, quantizationOf, shortHex,
} from './details';

const SMOL = `---
library_name: transformers
license: apache-2.0
language:
- en
pipeline_tag: text-generation
---


# SmolLM2

![image/png](https://cdn.example/x.png)

##  Table of Contents

1. [Model Summary](##model-summary)
2. [Limitations](##limitations)

## Model Summary

SmolLM2 is a family of compact language models available in three size: 135M, 360M, and 1.7B parameters. They are capable of solving a wide range of tasks. More details in our paper https://arxiv.org/abs/2502.02737
`;
const TIMM = `---
tags:
- image-classification
- timm
license: apache-2.0
---
# Model card for mobilenetv3_small_100.lamb_in1k

A MobileNet-v3 image classification model. Trained on ImageNet-1k in \`timm\` using recipe template described below.

Recipe details:
 * A LAMB optimizer

## Model Details
- **Model Stats:**
  - Params (M): 2.5
`;

function build(over: Partial<ManifestBuild>): ManifestBuild {
  return { id: 'main', format: 'safetensors', sizeBytes: 1000, sha256: 'a'.repeat(64), shards: [], ...over };
}
const hardware = { minRamGb: null, minVramGb: null, accelerators: [], notes: '' };

describe('purpose line', () => {
  it('takes the first plain sentence, skipping headings, images and lists, without breaking on decimals', () => {
    expect(purposeOf(SMOL)).toBe('SmolLM2 is a family of compact language models available in three size: 135M, 360M, and 1.7B parameters.');
    expect(purposeOf(TIMM)).toBe('A MobileNet-v3 image classification model.');
  });

  it('prefers a front matter description and returns null for nothing usable', () => {
    expect(purposeOf('---\ndescription: "A tiny test model for checks."\n---\n# x\n')).toBe('A tiny test model for checks.');
    expect(purposeOf('# Only a heading\n\n- a list\n')).toBeNull();
    expect(purposeOf(null)).toBeNull();
  });
});

describe('README facts', () => {
  it('reads parameters only when stated plainly', () => {
    expect(paramsOf(TIMM)).toBe('2.5M');
    expect(paramsOf('# x\n\nParameters: 8.2B in total\n')).toBe('8.2B');
    expect(paramsOf(SMOL)).toBeNull();
  });

  it('reads front matter lists in block and inline form', () => {
    expect(frontMatterList(SMOL, 'language')).toEqual(['en']);
    expect(frontMatterList('---\nlanguage: [en, ar]\n---\n', 'language')).toEqual(['en', 'ar']);
    expect(languagesOf('---\nlanguage:\n- en\n- ar\n- zz\n---\n')).toEqual(['English', 'Arabic', 'zz']);
  });
});

describe('builds', () => {
  it('names builds by format and quantization, from the field or the id', () => {
    expect(quantizationOf({ id: 'model-q4_k_m.gguf' })).toBe('Q4_K_M');
    expect(quantizationOf({ id: 'x', quantization: 'q8_0' })).toBe('Q8_0');
    expect(quantizationOf({ id: 'main' })).toBeNull();
    expect(buildLabels([build({ format: 'gguf', id: 'model-q4_k_m.gguf' }), build({ id: 'main' })])).toEqual(['GGUF Q4_K_M', 'Safetensors']);
    expect(buildLabels([build({ id: 'a' }), build({ id: 'b' })])).toEqual(['Safetensors (a)', 'Safetensors (b)']);
  });

  it('gives each build a one-line hint with its file count and memory when stated', () => {
    const shard = { index: 0, path: 'a', sizeBytes: 1, sha256: 'b'.repeat(64), sources: [] };
    expect(buildHint(build({ shards: [shard, shard] }), { hardware })).toBe('Original weights · 2 files');
    expect(buildHint(build({ format: 'gguf', id: 'q8_0', shards: [shard] }), { hardware: { ...hardware, minRamGb: 12 } }))
      .toBe('Near full quality, 12 GB+ memory · 1 file');
    expect(buildHint(build({ format: 'gguf', id: 'x', quantization: 'Q4_K_M' }), { hardware })).toMatch(/^Smallest, for laptops/);
  });

  it('writes the pull command with --build only when there is a choice, and @vN for older versions', () => {
    const one = { builds: [build({ id: 'main' })] };
    const two = { builds: [build({ id: 'main' }), build({ id: 'q4' })] };
    expect(pullCommand('org/m', one, 'main')).toBe('tessera pull org/m');
    expect(pullCommand('org/m', two, 'q4')).toBe('tessera pull org/m --build q4');
    expect(pullCommand('org/m', two, 'q4', 2)).toBe('tessera pull org/m@v2 --build q4');
  });
});

describe('fact chips', () => {
  it('shows only facts the files state', () => {
    const manifest = { builds: [build({ sizeBytes: 272_581_904 })], license: 'apache-2.0', hardware } as unknown as Manifest;
    expect(factChips(manifest, SMOL)).toEqual([
      { value: 'Text generation' }, { value: '273 MB', rest: undefined }, { value: 'Safetensors', rest: undefined },
      { value: 'Apache-2.0' }, { value: 'English' },
    ]);
    const plain = { builds: [build({ format: 'gguf', sizeBytes: 120_000 })], license: 'NOASSERTION', hardware } as unknown as Manifest;
    expect(factChips(plain, null).map(chip => chip.value)).toEqual(['120 KB', 'GGUF']);
  });

  it('shortens hex values', () => {
    expect(shortHex('0x4b91078b2374c956A65F7Af0999CaE0a935E6821')).toBe('0x4b91…6821');
  });
});
