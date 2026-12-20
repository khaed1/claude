import { useEffect, useState } from 'react';
import { useHub, useLoad, type Hub, type HubResult, type RepoSummary, type SummaryPage } from '../data';
import type { ContentSuccess } from '../content';
import { catalogFactsOf, type CatalogFacts } from './catalog';

/** The most repositories a list reads before it says it is showing a part. */
export const LIST_LIMIT = 500;
const PAGE = 100;

/** Read registry summaries page by page, up to {@link LIST_LIMIT}. */
export async function loadAllSummaries(hub: Hub, limit = LIST_LIMIT): Promise<HubResult<SummaryPage>> {
  const rows: RepoSummary[] = [];
  let total = 0n;
  for (let offset = 0; offset < limit; offset += PAGE) {
    const page = await hub.summaries(offset, Math.min(PAGE, limit - offset));
    if (!page.ok) return page;
    total = page.data.total;
    rows.push(...page.data.rows);
    if (BigInt(offset + PAGE) >= total || page.data.rows.length === 0) break;
  }
  return { ok: true, data: { total, rows } };
}

export function useRepoList(limit = LIST_LIMIT) {
  return useLoad(hub => loadAllSummaries(hub, limit), [limit]);
}

/** Newest head commit first; repositories without a commit go last, by creation time. */
export function byRecent(a: RepoSummary, b: RepoSummary): number {
  const time = (row: RepoSummary) => Number(row.head?.timestamp ?? row.repo.createdAt);
  const empty = (row: RepoSummary) => (row.head ? 0 : 1);
  return empty(a) - empty(b) || time(b) - time(a) || a.slug.localeCompare(b.slug);
}

export type ManifestState =
  | { status: 'loading' }
  | { status: 'ready'; content: ContentSuccess; facts: CatalogFacts }
  | { status: 'failed'; message: string };

/**
 * Checked manifests already read in this tab, per hub, so returning to the
 * list does not read them again. Only successes are kept; a failure is retried.
 * (The IndexedDB cache holds no proof, so it cannot stand in for a check.)
 */
const session = new WeakMap<Hub, Map<string, ManifestState>>();

function sessionOf(hub: Hub): Map<string, ManifestState> {
  let map = session.get(hub);
  if (!map) session.set(hub, map = new Map());
  return map;
}

/** How many manifests are read at once. */
export const MANIFEST_CONCURRENCY = 8;

/**
 * Load the head manifests of `rows`, {@link MANIFEST_CONCURRENCY} at a time in
 * row order, and report each as it arrives. Manifests checked earlier in this
 * tab are reused. Rows without a commit are left out of the map.
 */
export function useManifests(rows: readonly RepoSummary[] | null): ReadonlyMap<string, ManifestState> {
  const hub = useHub();
  const cids = rows ? Array.from(new Set(rows.flatMap(row => (row.head ? [row.head.manifestCID] : [])))) : [];
  const key = cids.join('\n');
  const [states, setStates] = useState<ReadonlyMap<string, ManifestState>>(new Map());

  useEffect(() => {
    let active = true;
    const known = sessionOf(hub);
    const queue = cids.filter(cid => !known.has(cid));
    setStates(new Map(cids.map(cid => [cid, known.get(cid) ?? { status: 'loading' } as const])));
    async function worker() {
      for (let cid = queue.shift(); cid !== undefined; cid = queue.shift()) {
        let state: ManifestState;
        try {
          const result = await hub.manifest(cid);
          state = result.ok
            ? { status: 'ready', content: result.data, facts: catalogFactsOf(result.data) }
            : { status: 'failed', message: result.error.message };
        } catch {
          state = { status: 'failed', message: 'Could not read the file list.' };
        }
        if (state.status === 'ready') known.set(cid, state);
        if (!active) return;
        const done = state;
        const id = cid;
        setStates(previous => new Map(previous).set(id, done));
      }
    }
    void Promise.all(Array.from({ length: MANIFEST_CONCURRENCY }, worker));
    return () => { active = false; };
    // `key` stands for `cids`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hub, key]);

  return states;
}

export function manifestOf(states: ReadonlyMap<string, ManifestState>, row: RepoSummary): ManifestState | null {
  if (!row.head) return null;
  return states.get(row.head.manifestCID) ?? { status: 'loading' };
}
