import { describe, expect, it } from 'vitest';
import type { RepoSummary } from '../data';
import type { Manifest } from '../manifest';
import {
  avatarTiles, formatBytes, formatsOf, licenseLabel, mirroredFrom, networksOf, relationText, sizeText, splitSlug,
  taskOf, timeAgo, totalFiles,
} from './present';

function manifest(parts: Record<string, unknown>): Manifest {
  return { builds: [], links: [], license: '', ...parts } as unknown as Manifest;
}

const build = (format: string, sizeBytes: number, types: string[], torrent = false) => ({
  format, sizeBytes,
  bittorrent: torrent ? { infoHash: 'ab'.repeat(20) } : undefined,
  shards: [{ sources: types.map(type => ({ type })) }],
});

describe('presentation helpers', () => {
  it('splits a slug into namespace and name', () => {
    expect(splitSlug('archive/timm/resnet18.a1_in1k')).toEqual({ namespace: 'archive/timm/', name: 'resnet18.a1_in1k' });
    expect(splitSlug('solo')).toEqual({ namespace: '', name: 'solo' });
  });

  it('describes a derived model in words', () => {
    const summary = (relation: number, baseSlug: string | null) =>
      ({ repo: { relation }, baseSlug }) as unknown as Pick<RepoSummary, 'repo' | 'baseSlug'>;
    expect(relationText(summary(0, null))).toBeNull();
    expect(relationText(summary(1, 'e2e-test/demo-base'))).toBe('Fine-tune of demo-base');
    expect(relationText(summary(2, null))).toBe('Quantized from another model');
    expect(relationText(summary(3, 'a/b'))).toBe('Adapter for b');
    expect(relationText(summary(4, 'a/b'))).toBe('Merge of b');
  });

  it('finds the networks, formats, sizes and file count of a manifest', () => {
    const m = manifest({
      builds: [build('GGUF', 3_300_000_000, ['filecoin', 'https'], true), build('safetensors', 8_700_000_000, ['arweave', 'other'])],
    });
    expect([...networksOf(m)].sort()).toEqual(['arweave', 'bittorrent', 'filecoin', 'https']);
    expect(formatsOf(m)).toEqual(['gguf', 'safetensors']);
    expect(sizeText(m)).toBe('3.3 GB–8.7 GB');
    expect(totalFiles(m)).toBe(2);
    expect(sizeText(manifest({}))).toBeNull();
  });

  it('counts a bittorrent-v1 source as BitTorrent', () => {
    expect([...networksOf(manifest({ builds: [build('gguf', 1, ['bittorrent-v1'])] }))]).toEqual(['bittorrent']);
  });

  it('formats bytes in decimal units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(999)).toBe('999 B');
    expect(formatBytes(120_000)).toBe('120 KB');
    expect(formatBytes(46_800_000)).toBe('46.8 MB');
    expect(formatBytes(272_581_904)).toBe('273 MB');
    expect(formatBytes(2_000_000_000)).toBe('2 GB');
  });

  it('writes licences the usual way and hides empty ones', () => {
    expect(licenseLabel('apache-2.0')).toBe('Apache-2.0');
    expect(licenseLabel('MIT')).toBe('MIT');
    expect(licenseLabel('custom-licence')).toBe('custom-licence');
    expect(licenseLabel('')).toBeNull();
    expect(licenseLabel('NOASSERTION')).toBeNull();
  });

  it('reads the task from README front matter only', () => {
    expect(taskOf('---\nlicense: mit\npipeline_tag: text-generation\n---\n# Hi')).toBe('Text generation');
    expect(taskOf('---\ntags:\n  - timm\n  - image-classification\n---\n')).toBe('Image classification');
    expect(taskOf('---\npipeline_tag: feature-extraction\n---\n')).toBe('Embeddings');
    expect(taskOf('# pipeline_tag: text-generation')).toBeNull();
    expect(taskOf('---\nlicense: mit\n')).toBeNull();
    expect(taskOf(null)).toBeNull();
  });

  it('names the Hugging Face source of a mirror and ignores other links', () => {
    const link = (href: string, rel = 'source') => manifest({ links: [{ rel, href }] });
    expect(mirroredFrom(link('https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct'))).toEqual({
      site: 'Hugging Face', name: 'HuggingFaceTB/SmolLM2-135M-Instruct',
    });
    expect(mirroredFrom(link('http://huggingface.co/a/b'))).toBeNull();
    expect(mirroredFrom(link('https://huggingface.co.evil.example/a/b'))).toBeNull();
    expect(mirroredFrom(link('https://huggingface.co/a/b', 'homepage'))).toBeNull();
    expect(mirroredFrom(link('not a url'))).toBeNull();
  });

  it('says how long ago something happened', () => {
    const now = 1_700_000_000_000;
    expect(timeAgo(now / 1000 - 10, now)).toBe('just now');
    expect(timeAgo(now / 1000 - 7200, now)).toBe('2 hours ago');
    expect(timeAgo(BigInt(now / 1000 - 86400), now)).toBe('yesterday');
  });

  it('gives every owner a stable mosaic with one warm tile', () => {
    const tiles = avatarTiles('0x1234567890abcdef1234567890abcdef12345678');
    expect(tiles).toHaveLength(9);
    expect(tiles.filter(tile => tile === 'warm')).toHaveLength(1);
    expect(tiles.filter(tile => tile !== 'off').length).toBeGreaterThanOrEqual(4);
    expect(avatarTiles('0x1234567890ABCDEF1234567890ABCDEF12345678')).toEqual(tiles);
  });
});
