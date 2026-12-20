/**
 * Models list logic: search, filters, facet counts, sorting and the active
 * filter chips. Pure: no network, no DOM.
 */
import type { RepoSummary } from '../../data';
import {
  MEMORY_SIZES, MODEL_RELATIONS, NETWORKS, PARAM_RANGES,
  type MemorySize, type ModelRelation, type ModelsQuery, type Network, type ParamRange,
} from '../../ui';
import { fitsMemory, memoryLabel, paramRangeOf, PARAM_RANGE_LABELS, type CatalogFacts } from '../../model/catalog';
import { languageName } from '../../model/details';
import {
  formatLabel, licenseLabel, NETWORK_LABELS, RELATION_FILTER_LABELS, relationOf, splitSlug, taskLabel,
} from '../../model/present';
import { byRecent, manifestOf, type ManifestState } from '../../model/registry';

type Manifests = ReadonlyMap<string, ManifestState>;

/** Filter groups, in rail order. */
/** More languages than this and a model is filed under {@link MULTILINGUAL} instead of each one. */
export const MULTILINGUAL_AFTER = 9;
export const MULTILINGUAL = 'multilingual';

export const GROUPS = ['task', 'mem', 'params', 'format', 'license', 'lang', 'relation', 'net', 'copies'] as const;
export type Group = (typeof GROUPS)[number];

/** Groups read from the manifest or README; a row whose manifest has not been checked never matches them. */
const MANIFEST_GROUPS: readonly Group[] = ['task', 'mem', 'params', 'format', 'license', 'lang', 'net', 'copies'];

/** "On 3+ networks". */
export const MANY_COPIES = 3;

const FORMAT_KEY = /^[a-z0-9._+-]{1,32}$/;

function factsOfState(state: ManifestState | null): CatalogFacts | null {
  return state?.status === 'ready' ? state.facts : null;
}

/** True when a group has a value in the query. */
export function isActive(query: ModelsQuery, group: Group): boolean {
  const value = query[group];
  return Array.isArray(value) ? value.length > 0 : value !== undefined;
}

/** True when any filter needs the manifest. */
export function needsManifest(query: ModelsQuery): boolean {
  return MANIFEST_GROUPS.some(group => isActive(query, group));
}

/** The values a row has for a group. Memory and copies are "at least"/"fits in" values, so a row has several. */
export function valuesOf(group: Group, row: RepoSummary, facts: CatalogFacts | null): string[] {
  if (group === 'relation') {
    const relation = relationOf(Number(row.repo.relation));
    return relation === 'unknown' ? [] : [relation];
  }
  if (!facts) return [];
  switch (group) {
    case 'task':
      return facts.taskTag ? [facts.taskTag] : [];
    case 'mem':
      return MEMORY_SIZES.filter(size => fitsMemory(facts.memoryGb, size)).map(String);
    case 'params': {
      const range = paramRangeOf(facts.params);
      return range ? [range] : [];
    }
    case 'format':
      return facts.formats.filter(format => FORMAT_KEY.test(format));
    case 'license':
      return facts.licenseKey ? [facts.licenseKey] : [];
    case 'lang':
      // A model listing dozens of languages (Whisper lists 99) would bury the rest; it gets one value.
      return facts.languages.length > MULTILINGUAL_AFTER ? [MULTILINGUAL] : [...facts.languages];
    case 'net':
      return [...facts.networks];
    case 'copies':
      return facts.networks.size >= MANY_COPIES ? [String(MANY_COPIES)] : [];
  }
}

function selected(query: ModelsQuery, group: Group): string[] {
  const value = query[group];
  if (value === undefined) return [];
  return Array.isArray(value) ? value.map(String) : [String(value)];
}

function groupMatches(group: Group, row: RepoSummary, facts: CatalogFacts | null, query: ModelsQuery): boolean {
  if (!isActive(query, group)) return true;
  if (group === 'copies') return facts !== null && facts.networks.size >= (query.copies ?? 0);
  const have = valuesOf(group, row, facts);
  const want = selected(query, group);
  // Every selected network must hold a copy; other groups match any selected value.
  return group === 'net' ? want.every(value => have.includes(value)) : want.some(value => have.includes(value));
}

/** Text a search can match: names, owner, task, tags, licence, languages and formats. */
export function searchText(row: RepoSummary, facts: CatalogFacts | null): string {
  const parts = [row.slug, splitSlug(row.slug).name, row.repo.owner];
  if (facts) {
    if (facts.mirror) parts.push(facts.mirror.name);
    if (facts.taskTag) parts.push(facts.taskTag, taskLabel(facts.taskTag));
    parts.push(...facts.tags);
    if (facts.licenseKey) parts.push(facts.licenseKey, licenseLabel(facts.licenseKey) ?? '');
    for (const code of facts.languages) parts.push(code, languageName(code));
    for (const format of facts.formats) parts.push(format, formatLabel(format));
  }
  return parts.join('\n').toLowerCase();
}

/** Every word of the search must appear somewhere in the row's text. */
export function searchMatches(row: RepoSummary, facts: CatalogFacts | null, q: string | undefined): boolean {
  const words = (q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = searchText(row, facts);
  return words.every(word => text.includes(word));
}

/** Apply the search and every filter group, optionally leaving one group out (for its own counts). */
export function matches(row: RepoSummary, manifests: Manifests, query: ModelsQuery, except?: Group): boolean {
  const facts = factsOfState(manifestOf(manifests, row));
  if (!searchMatches(row, facts, query.q)) return false;
  return GROUPS.every(group => group === except || groupMatches(group, row, facts, query));
}

function size(facts: CatalogFacts | null, which: 'minBytes' | 'maxBytes'): number | null {
  return facts?.[which] ?? null;
}

/**
 * Sort a filtered list. Most copies counts networks holding a copy. Largest
 * goes by the biggest build, smallest by the smallest build. Rows without the
 * fact go last, newest first; ties go by recency.
 */
export function sortRows(rows: readonly RepoSummary[], sort: ModelsQuery['sort'], manifests: Manifests = new Map()): RepoSummary[] {
  const copy = [...rows];
  const facts = (row: RepoSummary) => factsOfState(manifestOf(manifests, row));
  const by = (key: (row: RepoSummary) => number | null, direction: 1 | -1) => (a: RepoSummary, b: RepoSummary) => {
    const x = key(a);
    const y = key(b);
    if (x === null || y === null) return (x === null ? 1 : 0) - (y === null ? 1 : 0) || byRecent(a, b);
    return (x - y) * direction || byRecent(a, b);
  };
  switch (sort) {
    case 'name':
      return copy.sort((a, b) => a.slug.localeCompare(b.slug));
    case 'copies':
      return copy.sort(by(row => facts(row)?.networks.size ?? null, -1));
    case 'largest':
      return copy.sort(by(row => size(facts(row), 'maxBytes'), -1));
    case 'smallest':
      return copy.sort(by(row => size(facts(row), 'minBytes'), 1));
    default:
      return copy.sort(byRecent);
  }
}

export interface Facets {
  /**
   * For each group, the count of each value among rows that match the search
   * and every other group. Values no row has are absent.
   */
  counts: Record<Group, Map<string, number>>;
  /** For each group, every value any row has (over all rows), with its count. */
  all: Record<Group, Map<string, number>>;
  /** Rows whose manifest is still loading; facet counts may still grow. */
  pending: number;
  /** Rows with a commit, whose manifest is read. */
  readable: number;
}

function emptyGroups(): Record<Group, Map<string, number>> {
  return Object.fromEntries(GROUPS.map(group => [group, new Map<string, number>()])) as Record<Group, Map<string, number>>;
}

function bump(map: Map<string, number>, value: string) {
  map.set(value, (map.get(value) ?? 0) + 1);
}

/** Facet counts. Each group's counts ignore that group's own selection, so choices within a group stay visible. */
export function facets(rows: readonly RepoSummary[], manifests: Manifests, query: ModelsQuery = {}): Facets {
  const counts = emptyGroups();
  const all = emptyGroups();
  let pending = 0;
  let readable = 0;
  for (const row of rows) {
    const state = manifestOf(manifests, row);
    if (state) readable += 1;
    if (state?.status === 'loading') pending += 1;
    const facts = factsOfState(state);
    for (const group of GROUPS) {
      const values = valuesOf(group, row, facts);
      for (const value of values) bump(all[group], value);
      if (values.length && matches(row, manifests, query, group)) for (const value of values) bump(counts[group], value);
    }
  }
  return { counts, all, pending, readable };
}

/** Values to offer for a group: those some row has, plus selected ones (so they can be cleared), most common first. */
export function optionsOf(group: Group, counts: Facets, query: ModelsQuery): string[] {
  const order: Partial<Record<Group, readonly string[]>> = {
    mem: MEMORY_SIZES.map(String), params: PARAM_RANGES, relation: MODEL_RELATIONS, net: NETWORKS,
  };
  const values = new Set([...counts.all[group].keys(), ...selected(query, group)]);
  const fixed = order[group];
  if (group === 'mem') {
    // Memory sizes are "fits in": once one size holds every model, larger ones add nothing.
    const known = Math.max(0, ...counts.all.mem.values());
    const enough = MEMORY_SIZES.map(String).find(value => (counts.all.mem.get(value) ?? 0) === known);
    const cut = enough === undefined ? Infinity : MEMORY_SIZES.map(String).indexOf(enough);
    return MEMORY_SIZES.map(String).filter((value, i) => (values.has(value) && i <= cut) || selected(query, group).includes(value));
  }
  if (fixed) return fixed.filter(value => values.has(value));
  return [...values].sort((a, b) => (counts.all[group].get(b) ?? 0) - (counts.all[group].get(a) ?? 0)
    || labelOf(group, a).localeCompare(labelOf(group, b)));
}

/** A value as the rail shows it. */
export function labelOf(group: Group, value: string): string {
  switch (group) {
    case 'task': return taskLabel(value);
    case 'mem': return memoryLabel(Number(value) as MemorySize);
    case 'params': return PARAM_RANGE_LABELS[value as ParamRange] ?? value;
    case 'format': return formatLabel(value);
    case 'license': return licenseLabel(value) ?? value;
    case 'lang': return value === MULTILINGUAL ? 'Multilingual (10+ languages)' : languageName(value);
    case 'relation': return RELATION_FILTER_LABELS[value as ModelRelation] ?? value;
    case 'net': return `Kept on ${NETWORK_LABELS[value as Network] ?? value}`;
    case 'copies': return `On ${value}+ networks`;
  }
}

/** The query with one value of a group switched on or off. Memory and copies hold one value. */
export function toggleValue(query: ModelsQuery, group: Group, value: string): ModelsQuery {
  if (group === 'mem') return { ...query, mem: query.mem === Number(value) ? undefined : Number(value) as MemorySize };
  if (group === 'copies') return { ...query, copies: query.copies === Number(value) ? undefined : Number(value) };
  const list = selected(query, group);
  const next = list.includes(value) ? list.filter(item => item !== value) : [...list, value];
  return { ...query, [group]: next.length ? next : undefined };
}

export interface Chip {
  readonly key: string;
  readonly label: string;
  /** The query without this filter. */
  readonly without: ModelsQuery;
}

/** One chip per active filter, in rail order, the search first. */
export function activeChips(query: ModelsQuery): Chip[] {
  const chips: Chip[] = [];
  if (query.q) chips.push({ key: 'q', label: `Search: ${query.q}`, without: { ...query, q: undefined } });
  for (const group of GROUPS) {
    for (const value of selected(query, group)) {
      const label = group === 'mem' ? `Runs on ${labelOf(group, value)}` : labelOf(group, value);
      chips.push({ key: `${group}-${value}`, label, without: toggleValue(query, group, value) });
    }
  }
  return chips;
}

/** The query with every filter and the search removed; the sort stays. */
export function cleared(query: ModelsQuery): ModelsQuery {
  return query.sort ? { sort: query.sort } : {};
}

/**
 * When nothing matches: the one filter whose removal brings back the most
 * models (the latest on a tie), and how many. Null when removing any single
 * filter still leaves nothing.
 */
export function bestRemoval(rows: readonly RepoSummary[], manifests: Manifests, query: ModelsQuery): { chip: Chip; count: number } | null {
  let best: { chip: Chip; count: number } | null = null;
  for (const chip of activeChips(query)) {
    const count = rows.filter(row => matches(row, manifests, chip.without)).length;
    if (count > 0 && (!best || count >= best.count)) best = { chip, count };
  }
  return best;
}
