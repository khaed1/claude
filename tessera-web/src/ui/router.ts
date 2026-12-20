import { useMemo, useSyncExternalStore } from 'react';
import { keccak256, stringToBytes } from 'viem';
import { MODEL_RELATIONS } from './types';
import type { Bytes32, ModelRelation } from './types';

/** Storage networks shown in the availability strip, in strip order. */
export const NETWORKS = Object.freeze(['bittorrent', 'filecoin', 'arweave', 'ipfs', 'https'] as const);
export type Network = (typeof NETWORKS)[number];

/** Sort orders on the models list. `updated` is the default and is never written to the hash. */
export const MODEL_SORTS = Object.freeze(['updated', 'name', 'copies', 'largest', 'smallest'] as const);
export type ModelSort = (typeof MODEL_SORTS)[number];

/** "Runs on" memory sizes in GB. 80 stands for "80 GB or more". */
export const MEMORY_SIZES = Object.freeze([8, 16, 24, 48, 80] as const);
export type MemorySize = (typeof MEMORY_SIZES)[number];

/** Parameter count ranges: `0-1` is under 1B, `70-` is 70B and over. */
export const PARAM_RANGES = Object.freeze(['0-1', '1-7', '7-15', '15-70', '70-'] as const);
export type ParamRange = (typeof PARAM_RANGES)[number];

/**
 * Models list state. `q` searches in the browser. The list facets are
 * multi-select (a model matches any selected value) except `net`, where every
 * selected network must hold a copy, and the single values `mem` (fits in
 * that much memory) and `copies` (at least that many networks). An empty or
 * missing value means "any".
 */
export interface ModelsQuery {
  readonly q?: string;
  readonly task?: readonly string[];
  readonly mem?: MemorySize;
  readonly params?: readonly ParamRange[];
  readonly format?: readonly string[];
  readonly license?: readonly string[];
  readonly lang?: readonly string[];
  readonly relation?: readonly ModelRelation[];
  readonly net?: readonly Network[];
  readonly copies?: number;
  readonly sort?: ModelSort;
}

/** Model subviews; the card occupies the bare model route. */
export type ModelTab = 'card' | 'files' | 'versions' | 'reputation';
export const MODEL_TABS: readonly ModelTab[] = Object.freeze(['card', 'files', 'versions', 'reputation']);

/** All application routes. Unknown/malformed hashes retain their original text. */
export type Route =
  | { readonly kind: 'home' }
  | { readonly kind: 'models'; readonly query: ModelsQuery }
  | {
    readonly kind: 'model';
    readonly repoId: Bytes32;
    /** Present when the route was opened by name (`#/m/<slug>`); the repoId is then keccak256(slug). */
    readonly slug?: string;
    readonly tab: ModelTab;
    readonly commit?: Bytes32;
  }
  | { readonly kind: 'commit'; readonly commitHash: Bytes32 }
  | { readonly kind: 'datasets' }
  | { readonly kind: 'storage' }
  | { readonly kind: 'docs'; readonly section?: string }
  | { readonly kind: 'publish' }
  | { readonly kind: 'staking' }
  | { readonly kind: 'notFound'; readonly hash: string };

const bytes32 = /^0x[0-9a-fA-F]{64}$/;
const controlCharacters = /[\u0000-\u001f\u007f-\u009f]/u;
/** The registry's slug rule (ModelHubSpec.isValidSlug), 3 to 96 characters. */
const slugPattern = /^[A-Za-z0-9](?:[A-Za-z0-9._/-]{1,94})[A-Za-z0-9]$/;
const sectionPattern = /^[a-z][a-z0-9-]{0,31}$/;
const formatPattern = /^[A-Za-z0-9._+-]{1,32}$/;
const taskPattern = /^[a-z0-9][a-z0-9-]{0,47}$/;
const licensePattern = /^[a-z0-9][a-z0-9._+-]{0,63}$/;
const langPattern = /^[a-z0-9][a-z0-9-]{0,23}$/;
const modelsKeys = new Set(['q', 'task', 'mem', 'params', 'format', 'license', 'lang', 'relation', 'net', 'copies', 'sort']);
/** Keys of the old explorer (`#/?q=&relation=&format=&quant=&vram=`), still accepted. */
const legacyKeys = new Set(['q', 'relation', 'format', 'quant', 'vram']);
const STATIC: Record<string, Route> = {
  '/datasets': { kind: 'datasets' },
  '/storage': { kind: 'storage' },
  '/publish': { kind: 'publish' },
  '/staking': { kind: 'staking' },
};

function isBytes32(value: string): value is Bytes32 {
  return bytes32.test(value);
}

/** True for a string the registry would accept as a slug. */
export function isSlug(value: string): boolean {
  return slugPattern.test(value);
}

/** The registry's repoId for a slug: keccak256 of its UTF-8 bytes (ModelRegistry.repoIdOf). */
export function repoIdOfSlug(slug: string): Bytes32 {
  return keccak256(stringToBytes(slug));
}

/** True when the slug can be written as `#/m/<slug>` without reading as a tab. */
function slugFitsPath(slug: string): boolean {
  if (!isSlug(slug)) return false;
  const last = slug.slice(slug.lastIndexOf('/') + 1);
  return !(MODEL_TABS as readonly string[]).includes(last);
}

function readQuery(raw: string, allowed: ReadonlySet<string>): URLSearchParams | undefined {
  // URLSearchParams silently repairs malformed escapes; routes must not do that.
  try {
    if (controlCharacters.test(decodeURIComponent(raw.replace(/\+/g, ' ')))) return undefined;
  } catch {
    return undefined;
  }
  const query = new URLSearchParams(raw);
  const seen = new Set<string>();
  for (const [key] of query) {
    if (!allowed.has(key) || seen.has(key)) return undefined;
    seen.add(key);
  }
  return query;
}

function list<T extends string>(raw: string | null, accept: (item: string) => item is T): T[] | undefined | null {
  if (raw === null || raw === '') return undefined;
  const items = raw.split(',');
  if (!items.every(accept)) return null;
  return Array.from(new Set(items));
}

const isRelation = (item: string): item is ModelRelation => (MODEL_RELATIONS as readonly string[]).includes(item);
const isNetwork = (item: string): item is Network => (NETWORKS as readonly string[]).includes(item);
const isFormat = (item: string): item is string => formatPattern.test(item);
const isTask = (item: string): item is string => taskPattern.test(item);
const isLicense = (item: string): item is string => licensePattern.test(item);
const isLang = (item: string): item is string => langPattern.test(item);
const isParamRange = (item: string): item is ParamRange => (PARAM_RANGES as readonly string[]).includes(item);
const isSort = (item: string): item is ModelSort => (MODEL_SORTS as readonly string[]).includes(item);
const isMemory = (value: number): value is MemorySize => (MEMORY_SIZES as readonly number[]).includes(value);
const isCopies = (value: number) => Number.isInteger(value) && value >= 2 && value <= NETWORKS.length;

type MutableQuery = { -readonly [K in keyof ModelsQuery]: ModelsQuery[K] extends readonly (infer T)[] | undefined ? T[] : ModelsQuery[K] };

/** A whole number written plainly (no sign, leading zero or exponent). */
function plainNumber(raw: string | null): number | undefined | null {
  if (raw === null || raw === '') return undefined;
  return /^[1-9]\d{0,2}$/.test(raw) ? Number(raw) : null;
}

function parseModelsQuery(params: URLSearchParams, legacy: boolean): ModelsQuery | null {
  const query: MutableQuery = {};
  const q = params.get('q');
  if (q) query.q = q;
  const relation = list(params.get('relation'), isRelation);
  if (relation === null) return null;
  if (relation) query.relation = relation;
  const format = list(params.get('format')?.toLowerCase() ?? null, isFormat);
  if (format === null) return null;
  if (format) query.format = format;
  if (legacy) {
    // The old explorer took one relation and a decimal VRAM limit. VRAM and
    // quantization are not list facets any more; valid values are dropped.
    if (relation && relation.length > 1) return null;
    const vram = params.get('vram');
    if (vram !== null && vram !== '' && !/^\d+(?:\.\d+)?$/.test(vram)) return null;
    return query;
  }
  const lists = [
    ['task', isTask], ['license', isLicense], ['lang', isLang],
  ] as const;
  for (const [key, accept] of lists) {
    const values = list(params.get(key)?.toLowerCase() ?? null, accept);
    if (values === null) return null;
    if (values) query[key] = values;
  }
  const ranges = list(params.get('params'), isParamRange);
  if (ranges === null) return null;
  if (ranges) query.params = ranges;
  const net = list(params.get('net'), isNetwork);
  if (net === null) return null;
  if (net) query.net = net;
  const mem = plainNumber(params.get('mem'));
  if (mem === null || (mem !== undefined && !isMemory(mem))) return null;
  if (mem !== undefined) query.mem = mem as MemorySize;
  const copies = plainNumber(params.get('copies'));
  if (copies === null || (copies !== undefined && !isCopies(copies))) return null;
  if (copies !== undefined) query.copies = copies;
  const sort = params.get('sort');
  if (sort !== null && sort !== '') {
    if (!isSort(sort)) return null;
    if (sort !== 'updated') query.sort = sort;
  }
  return query;
}

/**
 * Parse only a location hash, without consulting the origin, path, or network.
 * An empty hash is Home. IDs retain their hex case. Unknown paths, query keys,
 * duplicate keys, invalid escapes, controls, and invalid filters return
 * `notFound` instead of throwing. Old explorer links (`#/?relation=…`) parse to
 * the models list; {@link isLegacyHash} tells the app to rewrite them.
 */
export function parseHash(hash: string): Route {
  const notFound: Route = { kind: 'notFound', hash };
  if (hash === '' || hash === '#/') return { kind: 'home' };
  if (!hash.startsWith('#/') || hash.slice(1).includes('#') || controlCharacters.test(hash)) return notFound;

  const question = hash.indexOf('?');
  const path = question < 0 ? hash.slice(1) : hash.slice(1, question);
  const rawQuery = question < 0 ? '' : hash.slice(question + 1);

  if (path === '/' || path === '/models') {
    const params = readQuery(rawQuery, path === '/' ? legacyKeys : modelsKeys);
    if (!params) return notFound;
    if (path === '/' && params.size === 0) return { kind: 'home' };
    const query = parseModelsQuery(params, path === '/');
    return query ? { kind: 'models', query } : notFound;
  }

  const model = /^\/model\/(0x[0-9a-fA-F]{64})(?:\/(files|versions|reputation))?$/.exec(path)
    ?? /^\/m\/(.+?)(?:\/(files|versions|reputation))?$/.exec(path);
  if (model) {
    const params = readQuery(rawQuery, new Set(['commit']));
    if (!params) return notFound;
    const commit = params.get('commit');
    if (commit !== null && !isBytes32(commit)) return notFound;
    const byName = path.startsWith('/m/');
    if (byName && !isSlug(model[1])) return notFound;
    return {
      kind: 'model',
      repoId: byName ? repoIdOfSlug(model[1]) : model[1] as Bytes32,
      ...(byName ? { slug: model[1] } : {}),
      tab: (model[2] ?? 'card') as ModelTab,
      ...(commit === null ? {} : { commit }),
    };
  }

  if (path === '/docs') {
    const params = readQuery(rawQuery, new Set(['section']));
    const section = params?.get('section');
    if (!params || (section !== null && section !== undefined && !sectionPattern.test(section))) return notFound;
    return section ? { kind: 'docs', section } : { kind: 'docs' };
  }

  if (rawQuery) return notFound;
  const commit = /^\/commit\/(0x[0-9a-fA-F]{64})$/.exec(path);
  if (commit) return { kind: 'commit', commitHash: commit[1] as Bytes32 };
  return STATIC[path] ?? notFound;
}

/** True for an old explorer link (`#/?…`) that should be rewritten to `#/models?…`. */
export function isLegacyHash(hash: string): boolean {
  return hash.startsWith('#/?') && parseHash(hash).kind === 'models';
}

function requireId(value: string): void {
  if (!isBytes32(value)) throw new TypeError('Route IDs must be 0x followed by 64 hexadecimal characters.');
}

function formatModelsQuery(query: ModelsQuery): string {
  const params = new URLSearchParams();
  if (query.q) {
    if (controlCharacters.test(query.q)) throw new TypeError('Invalid search text.');
    params.set('q', query.q);
  }
  const lists: [string, readonly string[] | undefined, (item: string) => boolean][] = [
    ['task', query.task, isTask],
    ['params', query.params, isParamRange],
    ['format', query.format, isFormat],
    ['license', query.license, isLicense],
    ['lang', query.lang, isLang],
    ['relation', query.relation, isRelation],
    ['net', query.net, isNetwork],
  ];
  for (const [key, values, accept] of lists) {
    if (!values || values.length === 0) continue;
    if (!values.every(accept)) throw new TypeError(`Invalid ${key} filter.`);
    params.set(key, values.join(','));
  }
  if (query.mem !== undefined) {
    if (!isMemory(query.mem)) throw new TypeError('Invalid memory filter.');
    params.set('mem', String(query.mem));
  }
  if (query.copies !== undefined) {
    if (!isCopies(query.copies)) throw new TypeError('Invalid copies filter.');
    params.set('copies', String(query.copies));
  }
  if (query.sort !== undefined && query.sort !== 'updated') {
    if (!isSort(query.sort)) throw new TypeError('Invalid sort.');
    params.set('sort', query.sort);
  }
  // Commas are safe in a hash; keep lists readable.
  return params.size ? `?${params.toString().replace(/%2C/g, ',')}` : '';
}

/**
 * Produce a gateway-independent hash with query values safely encoded.
 * Invalid programmatically supplied routes throw TypeError. A model route with
 * a slug becomes `#/m/<slug>` when the slug really names that repoId and does
 * not end in a tab name; otherwise it falls back to `#/model/<repoId>`.
 */
export function formatRoute(route: Route): string {
  switch (route.kind) {
    case 'home':
      return '#/';
    case 'models':
      return `#/models${formatModelsQuery(route.query)}`;
    case 'model': {
      requireId(route.repoId);
      if (!(MODEL_TABS as readonly string[]).includes(route.tab)) throw new TypeError('Invalid model tab.');
      if (route.commit !== undefined) requireId(route.commit);
      const named = route.slug !== undefined && slugFitsPath(route.slug)
        && repoIdOfSlug(route.slug) === route.repoId.toLowerCase();
      const base = named ? `#/m/${route.slug}` : `#/model/${route.repoId}`;
      return `${base}${route.tab === 'card' ? '' : `/${route.tab}`}${route.commit === undefined ? '' : `?commit=${route.commit}`}`;
    }
    case 'commit':
      requireId(route.commitHash);
      return `#/commit/${route.commitHash}`;
    case 'docs':
      if (route.section !== undefined && !sectionPattern.test(route.section)) throw new TypeError('Invalid docs section.');
      return route.section ? `#/docs?section=${route.section}` : '#/docs';
    case 'datasets':
    case 'storage':
    case 'publish':
    case 'staking':
      return `#/${route.kind}`;
    case 'notFound':
      return route.hash;
  }
}

/** The readable link for a model by name, e.g. `#/m/org/model/files`. */
export function modelHref(slug: string, tab: ModelTab = 'card', commit?: Bytes32): string {
  return formatRoute({ kind: 'model', repoId: repoIdOfSlug(slug), slug, tab, ...(commit ? { commit } : {}) });
}

/**
 * Navigate by setting location.hash only, preserving the gateway path and
 * browser Back/Forward history. With `replace`, the current history entry is
 * swapped instead (used for redirects and live filter edits).
 * Requires a browser; invalid routes throw before changing the location.
 */
export function navigate(route: Route, { replace = false }: { replace?: boolean } = {}): void {
  const hash = formatRoute(route);
  if (!hash.startsWith('#')) throw new TypeError('Navigation requires a hash.');
  if (replace) {
    const url = new URL(window.location.href);
    url.hash = hash;
    window.location.replace(url.toString());
  } else {
    window.location.hash = hash;
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/**
 * React subscription to hash changes, including native anchors and history
 * navigation. Cleans up on unmount; server rendering starts at Home.
 */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '');
  return useMemo(() => parseHash(hash), [hash]);
}
