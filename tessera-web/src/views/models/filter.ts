import type { RepoSummary } from '../../data';
import { MODEL_RELATIONS, NETWORKS, type ModelRelation, type ModelsQuery, type Network } from '../../ui';
import { relationOf, splitSlug } from '../../model/present';
import { byRecent, manifestOf, type ManifestState } from '../../model/registry';

type Manifests = ReadonlyMap<string, ManifestState>;

/** True when a filter needs the manifest (availability or format). */
export function needsManifest(query: ModelsQuery): boolean {
  return Boolean(query.net?.length || query.format?.length);
}

function nameMatches(row: RepoSummary, state: ManifestState | null, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const names = [row.slug, splitSlug(row.slug).name];
  if (state?.status === 'ready') {
    names.push(state.content.manifest.name);
    if (state.facts.mirror) names.push(state.facts.mirror.name);
  }
  return names.some(name => name.toLowerCase().includes(needle));
}

/**
 * Apply the list filters. Relations and formats match any selected value;
 * networks must all hold a copy ("kept on Filecoin and Arweave"). A row whose
 * manifest has not loaded, or failed its check, never matches a manifest filter.
 */
export function matches(row: RepoSummary, manifests: Manifests, query: ModelsQuery): boolean {
  const state = manifestOf(manifests, row);
  if (query.q && !nameMatches(row, state, query.q)) return false;
  if (query.relation?.length) {
    const relation = relationOf(Number(row.repo.relation));
    if (relation === 'unknown' || !query.relation.includes(relation)) return false;
  }
  if (!needsManifest(query)) return true;
  if (state?.status !== 'ready') return false;
  if (query.net?.length && !query.net.every(network => state.facts.networks.has(network))) return false;
  if (query.format?.length && !query.format.some(format => state.facts.formats.includes(format))) return false;
  return true;
}

export function sortRows(rows: readonly RepoSummary[], sort: ModelsQuery['sort']): RepoSummary[] {
  const copy = [...rows];
  return sort === 'name' ? copy.sort((a, b) => a.slug.localeCompare(b.slug)) : copy.sort(byRecent);
}

export interface Facets {
  relation: Map<ModelRelation, number>;
  net: Map<Network, number>;
  format: Map<string, number>;
  /** Rows whose manifest is still loading; facet counts may still grow. */
  pending: number;
}

/** Counts for each facet value over all rows (not only the filtered ones). */
export function facets(rows: readonly RepoSummary[], manifests: Manifests): Facets {
  const relation = new Map<ModelRelation, number>();
  const net = new Map<Network, number>();
  const format = new Map<string, number>();
  let pending = 0;
  for (const row of rows) {
    const value = relationOf(Number(row.repo.relation));
    if (value !== 'unknown') relation.set(value, (relation.get(value) ?? 0) + 1);
    const state = manifestOf(manifests, row);
    if (state?.status === 'loading') pending += 1;
    if (state?.status !== 'ready') continue;
    for (const network of state.facts.networks) net.set(network, (net.get(network) ?? 0) + 1);
    for (const item of state.facts.formats) format.set(item, (format.get(item) ?? 0) + 1);
  }
  return { relation, net, format, pending };
}

export const RELATION_ORDER = MODEL_RELATIONS;
export const NETWORK_ORDER = NETWORKS;
