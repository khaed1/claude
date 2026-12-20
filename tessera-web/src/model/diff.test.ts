import { describe, expect, it } from 'vitest';
import type { ManifestBuild } from '../manifest';
import { changeSummary, changeTitle, diffManifests, lastChanges } from './diff';

const sha = (c: string) => c.repeat(64);
function shard(path: string, s: string, size = 10, sources: { type: string; ref: string }[] = []) {
  return { index: 0, path, sizeBytes: size, sha256: sha(s), sources };
}
function m(...shards: ReturnType<typeof shard>[]) {
  const build: ManifestBuild = { id: 'main', format: 'gguf', sizeBytes: 0, sha256: sha('f'), shards };
  return { builds: [build] };
}

describe('manifest diff', () => {
  it('finds added, changed and removed files by build and path', () => {
    const v1 = m(shard('a.json', 'a'), shard('b.bin', 'b', 100));
    const v2 = m(shard('a.json', 'c', 20), shard('new.gguf', 'd', 8_700_000_000));
    const diff = diffManifests(v1, v2);
    expect(diff.added.map(f => f.path)).toEqual(['new.gguf']);
    expect(diff.changed.map(f => f.path)).toEqual(['a.json']);
    expect(diff.removed.map(f => f.path)).toEqual(['b.bin']);
    expect(diff.downloadBytes).toBe(8_700_000_020);
    expect(changeTitle(diff, false)).toBe('Added new.gguf, changed a.json, removed b.bin');
    expect(changeSummary(diff, false)).toBe('+1 file, 1 file changed, 1 file removed · 8.7 GB to download');
  });

  it('calls the first version the initial upload', () => {
    const diff = diffManifests(null, m(shard('a', 'a', 1000), shard('b', 'b', 500)));
    expect(changeTitle(diff, true)).toBe('Initial upload');
    expect(changeSummary(diff, true)).toBe('2 files · 1.5 KB');
  });

  it('names new copies when the files themselves did not change', () => {
    const before = m(shard('a', 'a'));
    const after = m(shard('a', 'a', 10, [{ type: 'filecoin', ref: 'x' }, { type: 'https', ref: 'https://h/x' }]));
    const diff = diffManifests(before, after);
    expect(changeTitle(diff, false)).toBe('Added copies on Filecoin, HTTPS mirror');
    expect(changeSummary(diff, false)).toBe('Same files, different copies');
    expect(changeTitle(diffManifests(before, before), false)).toBe('No file changes');
  });
});

describe('last change per file', () => {
  it('dates each file to the version since which its bytes are unchanged', () => {
    const changes = lastChanges([
      { version: 1, manifest: m(shard('a', 'a'), shard('b', 'b')) },
      { version: 2, manifest: m(shard('a', 'a'), shard('b', 'c')) },
      { version: 3, manifest: m(shard('a', 'a'), shard('b', 'c'), shard('n', 'n')) },
    ]);
    expect(changes.get('main/a')).toEqual({ version: 1, title: 'Initial upload' });
    expect(changes.get('main/b')).toEqual({ version: 2, title: 'Changed b' });
    expect(changes.get('main/n')).toEqual({ version: 3, title: 'Added n' });
  });

  it('stops at a version whose manifest could not be read', () => {
    const changes = lastChanges([
      { version: 1, manifest: m(shard('a', 'a')) },
      { version: 2, manifest: null },
      { version: 3, manifest: m(shard('a', 'a')) },
    ]);
    expect(changes.get('main/a')?.version).toBe(3);
  });
});
