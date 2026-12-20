/**
 * Facts the models list filters, sorts and searches on, read from a verified
 * manifest and its verified README. Pure: no network, no DOM. A fact is set
 * only when the publisher's own files state it (or, for memory, when it can be
 * estimated from the build sizes they recorded).
 */
import type { ContentSuccess } from '../content';
import type { Manifest } from '../manifest';
import { MEMORY_SIZES, PARAM_RANGES, type MemorySize, type ParamRange } from '../ui';
import { frontMatterList, languageCodesOf, paramCount, paramsFromName, paramsOf } from './details';
import { factsOf, licenseLabel, mirroredFrom, taskTagOf, type ManifestFacts } from './present';

/** Working memory on top of the weights when estimating what a build needs. */
export const MEMORY_OVERHEAD = 1.2;
const GIB = 1024 ** 3;

export interface CatalogFacts extends ManifestFacts {
  /** Task tag from the README, e.g. `text-generation`. */
  readonly taskTag: string | null;
  /** Parameter count and how it was written ("2.5M"), from the README, else the model's name. */
  readonly params: number | null;
  readonly paramsText: string | null;
  /** Bytes of the smallest and largest build. */
  readonly minBytes: number | null;
  readonly maxBytes: number | null;
  /** Estimated memory, in GB, needed to run the smallest build. */
  readonly memoryGb: number | null;
  /** Licence key, lowercased (`apache-2.0`); null when none is stated. */
  readonly licenseKey: string | null;
  /** Language codes, lowercased. */
  readonly languages: readonly string[];
  /** Front matter tags, lowercased. */
  readonly tags: readonly string[];
}

/**
 * Memory needed for the smallest build: the publisher's stated minimum when
 * there is one, else the build's size plus {@link MEMORY_OVERHEAD}. In GB
 * (2^30 bytes, as memory is sold).
 */
export function memoryEstimate(manifest: Pick<Manifest, 'builds' | 'hardware'>): number | null {
  const stated = [manifest.hardware.minVramGb, manifest.hardware.minRamGb]
    .filter((value): value is number => typeof value === 'number' && value > 0);
  if (stated.length) return Math.min(...stated);
  const sizes = manifest.builds.map(build => build.sizeBytes).filter(size => size > 0);
  if (!sizes.length) return null;
  return (Math.min(...sizes) * MEMORY_OVERHEAD) / GIB;
}

/** True when a model needing `needGb` runs in `size` GB. 80 means 80 GB or more: anything with a known need. */
export function fitsMemory(needGb: number | null, size: MemorySize): boolean {
  if (needGb === null) return false;
  return size === MEMORY_SIZES[MEMORY_SIZES.length - 1] || needGb <= size;
}

const RANGE_BOUNDS: Record<ParamRange, [number, number]> = {
  '0-1': [0, 1e9], '1-7': [1e9, 7e9], '7-15': [7e9, 15e9], '15-70': [15e9, 70e9], '70-': [70e9, Infinity],
};

/** The parameter range a count falls in (lower bound inclusive), or null when unknown. */
export function paramRangeOf(params: number | null): ParamRange | null {
  if (params === null || !(params > 0)) return null;
  return PARAM_RANGES.find(range => params >= RANGE_BOUNDS[range][0] && params < RANGE_BOUNDS[range][1]) ?? null;
}

export const PARAM_RANGE_LABELS: Record<ParamRange, string> = {
  '0-1': '<1B', '1-7': '1–7B', '7-15': '7–15B', '15-70': '15–70B', '70-': '70B+',
};

export function memoryLabel(size: MemorySize): string {
  return size === MEMORY_SIZES[MEMORY_SIZES.length - 1] ? `${size} GB+` : `${size} GB`;
}

/**
 * A value as the list's address writes it: lowercased, and any character the
 * address does not allow turned into `-`. Null when nothing usable is left.
 */
export function filterKey(value: string | null | undefined, max = 64): string | null {
  if (!value) return null;
  const key = value.trim().toLowerCase().replace(/[^a-z0-9._+-]+/g, '-').replace(/^[^a-z0-9]+/, '').slice(0, max);
  return key || null;
}

export function catalogFactsOf(content: ContentSuccess): CatalogFacts {
  const { manifest } = content;
  const readme = content.readme.status === 'verified' ? content.readme.text : manifest.readme?.content ?? null;
  const base = factsOf(content);
  const paramsText = paramsOf(readme)
    ?? paramsFromName(manifest.name)
    ?? paramsFromName(mirroredFrom(manifest)?.name);
  const sizes = manifest.builds.map(build => build.sizeBytes).filter(size => size > 0);
  const stated = licenseLabel(manifest.license) ? manifest.license : readme ? frontMatterList(readme, 'license')[0] ?? null : null;
  return {
    ...base,
    taskTag: taskTagOf(readme),
    params: paramCount(paramsText),
    paramsText,
    minBytes: sizes.length ? Math.min(...sizes) : null,
    maxBytes: sizes.length ? Math.max(...sizes) : null,
    memoryGb: memoryEstimate(manifest),
    licenseKey: stated && licenseLabel(stated) ? filterKey(stated) : null,
    languages: Array.from(new Set(languageCodesOf(readme)
      .map(code => filterKey(code.replace(/[._+]/g, '-'), 24)).filter((code): code is string => code !== null))),
    tags: readme ? Array.from(new Set(frontMatterList(readme, 'tags').map(tag => tag.toLowerCase()))) : [],
  };
}
