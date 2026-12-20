/**
 * Plain-language facts about a repository, computed from the registry record
 * and its verified manifest. Nothing here touches the network.
 */
import type { ContentResult, ContentSuccess, RepoSummary } from '../data';
import type { Manifest } from '../manifest';
import { frontMatterEnd } from '../ui/frontMatter';
import { MODEL_RELATIONS, NETWORKS, type ModelRelation, type Network } from '../ui';

export const NETWORK_LABELS: Record<Network, string> = {
  bittorrent: 'BitTorrent',
  filecoin: 'Filecoin',
  arweave: 'Arweave',
  ipfs: 'IPFS',
  https: 'HTTPS mirror',
};

/** `archive/timm/resnet18` → `{ namespace: 'archive/timm/', name: 'resnet18' }`. */
export function splitSlug(slug: string): { namespace: string; name: string } {
  const at = slug.lastIndexOf('/');
  return at < 0 ? { namespace: '', name: slug } : { namespace: slug.slice(0, at + 1), name: slug.slice(at + 1) };
}

export function relationOf(ordinal: number): ModelRelation | 'unknown' {
  return MODEL_RELATIONS[ordinal] ?? 'unknown';
}

const RELATION_WORDS: Record<Exclude<ModelRelation, 'BASE'>, string> = {
  FINETUNE: 'Fine-tune of',
  QUANTIZED: 'Quantized from',
  ADAPTER: 'Adapter for',
  MERGE: 'Merge of',
};

export const RELATION_FILTER_LABELS: Record<ModelRelation, string> = {
  BASE: 'Base models',
  FINETUNE: 'Fine-tunes',
  QUANTIZED: 'Quantized',
  ADAPTER: 'Adapters',
  MERGE: 'Merges',
};

/** "Fine-tune of demo-base", or null for a base model. */
export function relationText(row: Pick<RepoSummary, 'repo' | 'baseSlug'>): string | null {
  const relation = relationOf(Number(row.repo.relation));
  if (relation === 'BASE') return null;
  const base = row.baseSlug ? splitSlug(row.baseSlug).name : 'another model';
  return relation === 'unknown' ? `Derived from ${base}` : `${RELATION_WORDS[relation]} ${base}`;
}

function sourceNetwork(type: string): Network | null {
  if (type.startsWith('bittorrent')) return 'bittorrent';
  return (NETWORKS as readonly string[]).includes(type) ? type as Network : null;
}

/** Which of the five networks hold at least one file of any build. */
export function networksOf(manifest: Manifest): Set<Network> {
  const found = new Set<Network>();
  for (const build of manifest.builds) {
    if (build.bittorrent?.infoHash || build.bittorrent?.infoHashV2) found.add('bittorrent');
    for (const shard of build.shards) {
      for (const source of shard.sources) {
        const network = sourceNetwork(source.type);
        if (network) found.add(network);
      }
    }
  }
  return found;
}

export function formatsOf(manifest: Manifest): string[] {
  return Array.from(new Set(manifest.builds.map(build => build.format.toLowerCase()).filter(Boolean))).sort();
}

const FORMAT_LABELS: Record<string, string> = {
  safetensors: 'Safetensors', gguf: 'GGUF', onnx: 'ONNX', pytorch: 'PyTorch', pt: 'PyTorch', bin: 'PyTorch',
};
export function formatLabel(format: string): string {
  return FORMAT_LABELS[format.toLowerCase()] ?? format;
}

const LICENSES: Record<string, string> = {
  'apache-2.0': 'Apache-2.0', mit: 'MIT', 'bsd-3-clause': 'BSD-3-Clause', 'cc-by-4.0': 'CC-BY-4.0',
  'cc-by-sa-4.0': 'CC-BY-SA-4.0', 'cc-by-nc-4.0': 'CC-BY-NC-4.0', 'gpl-3.0': 'GPL-3.0', openrail: 'OpenRAIL',
  'bsd-2-clause': 'BSD-2-Clause', 'cc0-1.0': 'CC0-1.0', 'mpl-2.0': 'MPL-2.0', 'lgpl-3.0': 'LGPL-3.0', 'agpl-3.0': 'AGPL-3.0',
  'cc-by-nc-sa-4.0': 'CC-BY-NC-SA-4.0', 'creativeml-openrail-m': 'OpenRAIL-M', 'bigscience-openrail-m': 'OpenRAIL-M',
  llama2: 'Llama 2', llama3: 'Llama 3', 'llama3.1': 'Llama 3.1', 'llama3.2': 'Llama 3.2', 'llama3.3': 'Llama 3.3',
  gemma: 'Gemma', other: 'Other',
};
/** A licence as people write it; null when the publisher stated none. */
export function licenseLabel(license: string): string | null {
  if (!license || /^(noassertion|none|unknown)$/i.test(license)) return null;
  return LICENSES[license.toLowerCase()] ?? license;
}

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];
/** Decimal units, as storage and downloads are sold: 272,581,904 bytes → "273 MB". */
export function formatBytes(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  return `${value.toFixed(digits).replace(/\.0$/, '')} ${UNITS[unit]}`;
}

/** "273 MB", or "3.3–8.7 GB" when builds differ in size. */
export function sizeText(manifest: Manifest): string | null {
  const sizes = manifest.builds.map(build => build.sizeBytes).filter(size => size > 0);
  if (sizes.length === 0) return null;
  const min = Math.min(...sizes);
  const max = Math.max(...sizes);
  return min === max ? formatBytes(min) : `${formatBytes(min)}–${formatBytes(max)}`;
}

export function totalFiles(manifest: Manifest): number {
  return manifest.builds.reduce((sum, build) => sum + build.shards.length, 0);
}

const TASKS = [
  'text-generation', 'text2text-generation', 'image-classification', 'object-detection', 'image-segmentation',
  'automatic-speech-recognition', 'text-to-image', 'image-to-text', 'feature-extraction', 'sentence-similarity',
  'translation', 'summarization', 'fill-mask', 'text-classification', 'token-classification', 'question-answering',
  'text-to-speech', 'zero-shot-classification', 'image-text-to-text', 'depth-estimation',
];
const TASK_LABELS: Record<string, string> = {
  'automatic-speech-recognition': 'Speech recognition',
  'feature-extraction': 'Embeddings',
  'text2text-generation': 'Text generation',
};

export function taskLabel(tag: string): string {
  return TASK_LABELS[tag] ?? tag.charAt(0).toUpperCase() + tag.slice(1).replace(/-/g, ' ');
}

/**
 * The task tag named in a verified README's front matter (`pipeline_tag:`, or
 * a known task among `tags:`), e.g. `text-generation`. Front matter is read as
 * plain lines, not YAML.
 */
export function taskTagOf(readme: string | null | undefined): string | null {
  if (!readme) return null;
  const end = frontMatterEnd(readme);
  if (end === 0) return null;
  const lines = readme.slice(0, end).split(/\r?\n/);
  for (const line of lines) {
    const match = /^pipeline_tag:\s*["']?([a-z0-9-]+)["']?\s*$/.exec(line);
    if (match) return match[1];
  }
  let inTags = false;
  for (const line of lines) {
    if (/^tags:\s*$/.test(line)) { inTags = true; continue; }
    if (inTags) {
      const item = /^\s*-\s*["']?([a-z0-9-]+)["']?\s*$/.exec(line);
      if (!item) { inTags = false; continue; }
      if (TASKS.includes(item[1])) return item[1];
    }
  }
  return null;
}

/** The task as people say it ("Text generation"), or null. */
export function taskOf(readme: string | null | undefined): string | null {
  const tag = taskTagOf(readme);
  return tag ? taskLabel(tag) : null;
}

/** "Hugging Face" when the manifest names a huggingface.co source link. */
export function mirroredFrom(manifest: Manifest): { site: string; name: string } | null {
  for (const link of manifest.links) {
    if (link.rel !== 'source') continue;
    try {
      const url = new URL(link.href);
      if (url.protocol === 'https:' && url.hostname === 'huggingface.co') {
        const [owner, name] = url.pathname.split('/').filter(Boolean);
        if (owner && name) return { site: 'Hugging Face', name: `${owner}/${name}` };
      }
    } catch {
      // ignore malformed links
    }
  }
  return null;
}

/** Everything a list row or card shows about a verified manifest. */
export interface ManifestFacts {
  readonly networks: Set<Network>;
  readonly formats: string[];
  readonly size: string | null;
  readonly files: number;
  readonly task: string | null;
  readonly license: string;
  readonly mirror: { site: string; name: string } | null;
}

export function factsOf(content: ContentSuccess): ManifestFacts {
  const { manifest } = content;
  return {
    networks: networksOf(manifest),
    formats: formatsOf(manifest),
    size: sizeText(manifest),
    files: totalFiles(manifest),
    task: taskOf(content.readme.status === 'verified' ? content.readme.text : manifest.readme?.content),
    license: manifest.license,
    mirror: mirroredFrom(manifest),
  };
}

export function factsOfResult(result: ContentResult | undefined): ManifestFacts | null {
  return result?.ok ? factsOf(result) : null;
}

const UNITS_RTF: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86400], ['month', 30 * 86400], ['week', 7 * 86400], ['day', 86400], ['hour', 3600], ['minute', 60],
];
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "3 days ago", "yesterday", "just now". `seconds` is a Unix time. */
export function timeAgo(seconds: number | bigint, now: number = Date.now()): string {
  const diff = Math.round(Number(seconds) - now / 1000);
  for (const [unit, size] of UNITS_RTF) {
    if (Math.abs(diff) >= size) return rtf.format(Math.trunc(diff / size), unit);
  }
  return 'just now';
}

/**
 * The publisher's tile avatar: a 3x3 mosaic from the owner address. Every
 * repository by the same owner gets the same tiles. One tile is warm.
 */
export function avatarTiles(owner: string): ('on' | 'off' | 'warm')[] {
  const hex = owner.toLowerCase().replace(/^0x/, '').padEnd(40, '0');
  const bits = parseInt(hex.slice(-6), 16);
  const tiles: ('on' | 'off' | 'warm')[] = Array.from({ length: 9 }, (_, i) => ((bits >> i) & 1 ? 'on' : 'off'));
  // At least four filled tiles so every avatar reads as a mosaic.
  for (let i = 0; tiles.filter(tile => tile === 'on').length < 4; i += 2) tiles[i % 9] = 'on';
  tiles[parseInt(hex.slice(0, 2), 16) % 9] = 'warm';
  return tiles;
}
