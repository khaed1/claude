/**
 * Facts for the model page header, the build picker and the CLI line, read
 * from a verified manifest and its verified README. Pure: no network, no DOM.
 * A fact appears only when the publisher's own files state it.
 */
import type { Manifest, ManifestBuild, ManifestShard } from '../manifest';
import { frontMatterEnd } from '../ui/frontMatter';
import { formatBytes, formatLabel, licenseLabel, taskOf } from './present';

/** The README without its front matter block. */
export function readmeBody(readme: string): string {
  return readme.slice(frontMatterEnd(readme));
}

function frontMatterLines(readme: string): string[] {
  const end = frontMatterEnd(readme);
  return end === 0 ? [] : readme.slice(0, end).split(/\r?\n/);
}

/** Values of a front matter key, as a list (`key: a` or `key:` followed by `- a` lines). */
export function frontMatterList(readme: string, key: string): string[] {
  const lines = frontMatterLines(readme);
  const values: string[] = [];
  const unquote = (value: string) => value.trim().replace(/^["']|["']$/g, '').trim();
  for (let i = 0; i < lines.length; i += 1) {
    const match = new RegExp(`^${key}:\\s*(.*)$`).exec(lines[i]);
    if (!match) continue;
    const inline = match[1].trim();
    if (inline.startsWith('[') && inline.endsWith(']')) {
      values.push(...inline.slice(1, -1).split(',').map(unquote).filter(Boolean));
    } else if (inline) {
      values.push(unquote(inline));
    } else {
      for (let j = i + 1; j < lines.length; j += 1) {
        const item = /^\s*-(?!--)\s*(.+)$/.exec(lines[j]);
        if (!item) break;
        values.push(unquote(item[1]));
      }
    }
    break;
  }
  return values.filter(Boolean);
}

function plainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The README's first plain paragraph, cut to its first sentence or two (at
 * most about 220 characters). Headings, images, lists, tables, quotes, code
 * and HTML blocks are skipped. Null when there is no such paragraph.
 */
export function purposeOf(readme: string | null | undefined): string | null {
  if (!readme) return null;
  const description = frontMatterList(readme, 'description')[0];
  if (description && description.length > 12) return clip(plainText(description));
  const body = readmeBody(readme);
  let inFence = false;
  const paragraphs: string[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length) paragraphs.push(current.join(' '));
    current = [];
  };
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^(```|~~~)/.test(line)) { inFence = !inFence; flush(); continue; }
    if (inFence) continue;
    if (!line) { flush(); continue; }
    if (/^(#|!\[|<|\||>|[-*+]\s|\d+[.)]\s|---|===|\[!)/.test(line)) { flush(); continue; }
    current.push(line);
  }
  flush();
  for (const paragraph of paragraphs) {
    const text = plainText(paragraph);
    if (text.length >= 16 && /[a-z]/i.test(text) && !/:$/.test(text)) return clip(text);
  }
  return null;
}

function clip(text: string): string {
  // A sentence ends at . ! or ? followed by a space and a capital (not "1.7B" or "e.g. this").
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z])/).map(sentence => `${sentence} `);
  let out = '';
  for (const sentence of sentences) {
    if (out && (out + sentence).length > 220) break;
    out += sentence;
    if (out.length >= 40) break;
  }
  out = out.trim() || text;
  if (out.length > 240) out = `${out.slice(0, 237).replace(/\s+\S*$/, '')}…`;
  return out;
}

/**
 * Parameter count stated in the README: `Params (M): 2.5` (timm cards) or
 * `Parameters: 8.2B`. Null when it is not stated plainly.
 */
export function paramsOf(readme: string | null | undefined): string | null {
  if (!readme) return null;
  const body = readmeBody(readme);
  const timm = /Params\s*\(M\)\s*:?\**\s*([\d.]+)/i.exec(body);
  if (timm) return `${Number(timm[1])}M`;
  const stated = /\bParam(?:eter)?s(?:\s+count)?\**\s*:\**\s*([\d.]+)\s*([KMBT])\b/i.exec(body);
  if (stated) return `${Number(stated[1])}${stated[2].toUpperCase()}`;
  return null;
}

const LANGUAGES: Record<string, string> = {
  en: 'English', ar: 'Arabic', zh: 'Chinese', fr: 'French', de: 'German', es: 'Spanish', it: 'Italian',
  ja: 'Japanese', ko: 'Korean', pt: 'Portuguese', ru: 'Russian', hi: 'Hindi', tr: 'Turkish', nl: 'Dutch',
  pl: 'Polish', fa: 'Persian', he: 'Hebrew', id: 'Indonesian', vi: 'Vietnamese', th: 'Thai', ur: 'Urdu',
  sv: 'Swedish', uk: 'Ukrainian', multilingual: 'Many languages',
};

/** A language code ("ar") named in English ("Arabic"); unknown codes stay as written. */
let displayNames: Intl.DisplayNames | null | undefined;

export function languageName(code: string): string {
  const known = LANGUAGES[code.toLowerCase()];
  if (known) return known;
  if (displayNames === undefined) {
    try { displayNames = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' }); } catch { displayNames = null; }
  }
  try {
    return displayNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Language codes listed in the README's front matter (`language:`), lowercased. */
export function languageCodesOf(readme: string | null | undefined): string[] {
  if (!readme) return [];
  return Array.from(new Set(frontMatterList(readme, 'language').map(code => code.toLowerCase())));
}

/** Languages listed in the README's front matter (`language:`), named in English. */
export function languagesOf(readme: string | null | undefined): string[] {
  if (!readme) return [];
  return frontMatterList(readme, 'language').map(languageName);
}

const SCALE: Record<string, number> = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };

/** "2.5M" → 2,500,000. Null for anything else. */
export function paramCount(text: string | null | undefined): number | null {
  const match = text ? /^(\d+(?:\.\d+)?)([KMBT])$/i.exec(text.trim()) : null;
  return match ? Math.round(Number(match[1]) * SCALE[match[2].toUpperCase()]) : null;
}

/**
 * A parameter count written in a model's name the usual way, as its own part:
 * `Qwen3-8B`, `SmolLM2-135M-Instruct`, `phi_3.8b`. Null when there is none
 * or more than one different count.
 */
export function paramsFromName(name: string | null | undefined): string | null {
  if (!name) return null;
  const found = new Set<string>();
  for (const match of name.matchAll(/(?:^|[-_.\s/])(\d+(?:\.\d+)?)([MB])(?=$|[-_.\s/])/gi)) {
    found.add(`${Number(match[1])}${match[2].toUpperCase()}`);
  }
  return found.size === 1 ? [...found][0] : null;
}

/** The base model named in front matter (`base_model:`), if any. Informational only. */
export function baseModelOf(readme: string | null | undefined): string | null {
  if (!readme) return null;
  return frontMatterList(readme, 'base_model')[0] ?? null;
}

/** "Q4_K_M" from the build's quantization, or from a build id such as `model-q4_k_m.gguf`. */
export function quantizationOf(build: Pick<ManifestBuild, 'quantization' | 'id'>): string | null {
  if (build.quantization) return build.quantization.toUpperCase();
  const match = /(?:^|[-_.])((?:i?q\d(?:_[a-z0-9]+)*)|f16|bf16|fp16|fp32|f32|int8|int4)(?=$|[-_.])/i.exec(build.id);
  return match ? match[1].toUpperCase() : null;
}

/** "GGUF Q4_K_M", "Safetensors". Builds that would read the same get their id appended. */
export function buildLabels(builds: readonly ManifestBuild[]): string[] {
  const base = builds.map(build => {
    const quant = quantizationOf(build);
    return `${formatLabel(build.format)}${quant ? ` ${quant}` : ''}`;
  });
  return base.map((label, i) => (base.indexOf(label) !== base.lastIndexOf(label) ? `${label} (${builds[i].id})` : label));
}

/** One plain line under a build: who it is for, then how many files. */
export function buildHint(build: ManifestBuild, manifest: Pick<Manifest, 'hardware'>): string {
  const quant = quantizationOf(build)?.toLowerCase() ?? '';
  const format = build.format.toLowerCase();
  let use: string;
  if (/^i?q[2-4]/.test(quant)) use = 'Smallest, for laptops';
  else if (/^q[5-6]/.test(quant)) use = 'Balanced size and quality';
  else if (/^q8|int8/.test(quant)) use = 'Near full quality';
  else if (format === 'gguf') use = 'For llama.cpp, Ollama and LM Studio';
  else if (format === 'onnx') use = 'For ONNX Runtime';
  else if (format === 'safetensors') use = 'Original weights';
  else use = `${formatLabel(build.format)} files`;
  const memory = manifest.hardware.minRamGb ? `, ${manifest.hardware.minRamGb} GB+ memory` : '';
  const files = `${build.shards.length} file${build.shards.length === 1 ? '' : 's'}`;
  return `${use}${memory} · ${files}`;
}

/** `tessera pull <slug>[@vN] [--build <id>]`. `--build` only when there is more than one build. */
export function pullCommand(slug: string, manifest: Pick<Manifest, 'builds'>, buildId?: string, version?: number): string {
  const at = version === undefined ? '' : `@v${version}`;
  const build = manifest.builds.length > 1 && buildId ? ` --build ${buildId}` : '';
  return `tessera pull ${slug}${at}${build}`;
}

/** A fact chip: a bold value and an optional quieter word. */
export interface FactChip {
  readonly value: string;
  readonly rest?: string;
}

/** The header chips, each only when the publisher's files state it. */
export function factChips(manifest: Manifest, readme: string | null): FactChip[] {
  const chips: FactChip[] = [];
  const task = taskOf(readme);
  if (task) chips.push({ value: task });
  const params = paramsOf(readme);
  if (params) chips.push({ value: params, rest: 'params' });
  const first = manifest.builds[0];
  if (first && first.sizeBytes > 0) {
    chips.push({ value: formatBytes(first.sizeBytes), rest: manifest.builds.length > 1 ? 'default build' : undefined });
  }
  const formats = Array.from(new Set(manifest.builds.map(build => formatLabel(build.format))));
  if (formats.length > 0) chips.push({ value: formats[0], rest: formats.length > 1 ? `and ${formats.slice(1).join(', ')}` : undefined });
  const license = licenseLabel(manifest.license);
  if (license) chips.push({ value: license });
  const languages = languagesOf(readme);
  if (languages.length === 1) chips.push({ value: languages[0] });
  else if (languages.length > 1) {
    chips.push({ value: `${languages.length} languages`, rest: `incl. ${languages.slice(0, 3).join(', ')}` });
  }
  return chips;
}

/** Files of a build plus every build, flattened with their build. */
export interface FileRow {
  readonly build: ManifestBuild;
  readonly shard: ManifestShard;
  /** `buildId/path`: unique within a manifest. */
  readonly key: string;
}

export function fileRows(manifest: Pick<Manifest, 'builds'>): FileRow[] {
  return manifest.builds.flatMap(build => build.shards.map(shard => ({ build, shard, key: `${build.id}/${shard.path}` })));
}

/** "0x4b91…6821". */
export function shortHex(value: string, head = 6, tail = 4): string {
  return value.length <= head + tail + 1 ? value : `${value.slice(0, head)}…${value.slice(-tail)}`;
}
