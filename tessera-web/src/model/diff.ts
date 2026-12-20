/**
 * What changed between two versions of a model, from their verified
 * manifests. Files are matched by build id and path; a file changed when its
 * SHA-256 differs. Pure: no network.
 */
import type { Manifest } from '../manifest';
import { NETWORKS, type Network } from '../ui/router';
import { formatBytes, NETWORK_LABELS, networksOf } from './present';

export interface FileChange {
  readonly build: string;
  readonly path: string;
  readonly sizeBytes: number;
}

export interface ManifestDiff {
  readonly added: FileChange[];
  readonly changed: FileChange[];
  readonly removed: FileChange[];
  /** Bytes someone who has the previous version must download to update. */
  readonly downloadBytes: number;
  /** Networks that hold copies now and did not before, and the reverse (strip order). */
  readonly networksAdded: Network[];
  readonly networksRemoved: Network[];
}

type Indexed = Map<string, { sha256: string; sizeBytes: number; build: string; path: string }>;

function index(manifest: Pick<Manifest, 'builds'>): Indexed {
  const map: Indexed = new Map();
  for (const build of manifest.builds) {
    for (const shard of build.shards) {
      map.set(`${build.id}/${shard.path}`, { sha256: shard.sha256.toLowerCase(), sizeBytes: shard.sizeBytes, build: build.id, path: shard.path });
    }
  }
  return map;
}

/** Files added, changed and removed going from `previous` to `next`. `previous` null: everything is added. */
export function diffManifests(previous: Pick<Manifest, 'builds'> | null, next: Pick<Manifest, 'builds'>): ManifestDiff {
  const before = previous ? index(previous) : new Map() as Indexed;
  const after = index(next);
  const added: FileChange[] = [];
  const changed: FileChange[] = [];
  const removed: FileChange[] = [];
  for (const [key, file] of after) {
    const old = before.get(key);
    const entry = { build: file.build, path: file.path, sizeBytes: file.sizeBytes };
    if (!old) added.push(entry);
    else if (old.sha256 !== file.sha256) changed.push(entry);
  }
  for (const [key, file] of before) {
    if (!after.has(key)) removed.push({ build: file.build, path: file.path, sizeBytes: file.sizeBytes });
  }
  const downloadBytes = [...added, ...changed].reduce((sum, file) => sum + file.sizeBytes, 0);
  const was = previous ? networksOf(previous as Manifest) : new Set<Network>();
  const now = networksOf(next as Manifest);
  const networksAdded = previous ? NETWORKS.filter(network => now.has(network) && !was.has(network)) : [];
  const networksRemoved = NETWORKS.filter(network => was.has(network) && !now.has(network));
  return { added, changed, removed, downloadBytes, networksAdded, networksRemoved };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const base = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** "Initial upload", "Added model.gguf", "Changed 2 files", "No file changes". */
export function changeTitle(diff: ManifestDiff, first: boolean): string {
  if (first) return 'Initial upload';
  const parts: string[] = [];
  const name = (files: FileChange[], verb: string) => {
    if (files.length === 0) return;
    parts.push(files.length === 1 ? `${verb} ${base(files[0].path)}` : `${verb} ${plural(files.length, 'file')}`);
  };
  name(diff.added, 'Added');
  name(diff.changed, 'Changed');
  name(diff.removed, 'Removed');
  const names = (list: Network[]) => list.map(network => NETWORK_LABELS[network]).join(', ');
  if (parts.length === 0) {
    if (diff.networksAdded.length) return `Added copies on ${names(diff.networksAdded)}`;
    if (diff.networksRemoved.length) return `No longer listed on ${names(diff.networksRemoved)}`;
    return 'No file changes';
  }
  const text = parts.join(', ');
  return text.charAt(0) + text.slice(1).replace(/\b(Added|Changed|Removed)\b/g, word => word.toLowerCase());
}

/** "+1 file · 8.7 GB", "1 file changed · 11 KB", "15 files · 273 MB". */
export function changeSummary(diff: ManifestDiff, first: boolean): string {
  if (first) {
    const total = diff.added.reduce((sum, file) => sum + file.sizeBytes, 0);
    return `${plural(diff.added.length, 'file')} · ${formatBytes(total)}`;
  }
  const parts: string[] = [];
  if (diff.added.length) parts.push(`+${plural(diff.added.length, 'file')}`);
  if (diff.changed.length) parts.push(`${plural(diff.changed.length, 'file')} changed`);
  if (diff.removed.length) parts.push(`${plural(diff.removed.length, 'file')} removed`);
  if (parts.length === 0) return diff.networksAdded.length || diff.networksRemoved.length ? 'Same files, different copies' : 'Same files as before';
  return `${parts.join(', ')} · ${formatBytes(diff.downloadBytes)} to download`;
}

/** One version's manifest, oldest first in the lists below. `version` is 1-based. */
export interface VersionManifest {
  readonly version: number;
  readonly manifest: Pick<Manifest, 'builds'> | null;
}

export interface LastChange {
  /** The version that introduced the current bytes of this file. */
  readonly version: number;
  /** That version's change title ("Initial upload", "Added config.json"). */
  readonly title: string;
}

/**
 * For each file of the newest version in `versions` (oldest first), the
 * version since which its bytes are unchanged. A version whose manifest could
 * not be read (`null`) breaks the chain: files are then dated no earlier than
 * the version after it, which is a safe "at least since" answer.
 */
export function lastChanges(versions: readonly VersionManifest[]): Map<string, LastChange> {
  const result = new Map<string, LastChange>();
  const target = versions[versions.length - 1];
  if (!target?.manifest) return result;
  const titles = versions.map((entry, i) => {
    if (!entry.manifest) return null;
    const previous = i > 0 ? versions[i - 1].manifest : null;
    if (i > 0 && !previous) return null;
    return changeTitle(diffManifests(previous, entry.manifest), i === 0);
  });
  const indexes = versions.map(entry => (entry.manifest ? index(entry.manifest) : null));
  const current = indexes[indexes.length - 1] as Indexed;
  for (const [key, file] of current) {
    let since = versions.length - 1;
    for (let i = versions.length - 2; i >= 0; i -= 1) {
      const older = indexes[i];
      if (!older) break;
      const match = older.get(key);
      if (!match || match.sha256 !== file.sha256) break;
      since = i;
    }
    result.set(key, { version: versions[since].version, title: titles[since] ?? `Version ${versions[since].version}` });
  }
  return result;
}
