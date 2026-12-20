import { useEffect, useState } from 'react';
import { useHub, useLoad, type Hub, type HubResult, type RepoSummary, type SummaryPage } from '../data';
import type { ContentSuccess } from '../content';
import { factsOf, type ManifestFacts } from './present';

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
  | { status: 'ready'; content: ContentSuccess; facts: ManifestFacts }
  | { status: 'failed'; message: string };

/**
 * Load the head manifests of `rows`, four at a time, and report each as it
 * arrives. Rows without a commit are left out of the map.
 */
export function useManifests(rows: readonly RepoSummary[] | null): ReadonlyMap<string, ManifestState> {
  const hub = useHub();
  const cids = rows ? Array.from(new Set(rows.flatMap(row => (row.head ? [row.head.manifestCID] : [])))) : [];
  const key = cids.join('\n');
  const [states, setStates] = useState<ReadonlyMap<string, ManifestState>>(new Map());

  useEffect(() => {
    let active = true;
    const queue = [...cids];
    setStates(new Map(cids.map(cid => [cid, { status: 'loading' } as const])));
    async function worker() {
      for (let cid = queue.shift(); cid !== undefined; cid = queue.shift()) {
        let state: ManifestState;
        try {
          const result = await hub.manifest(cid);
          state = result.ok
            ? { status: 'ready', content: result.data, facts: factsOf(result.data) }
            : { status: 'failed', message: result.error.message };
        } catch {
          state = { status: 'failed', message: 'Could not read the file list.' };
        }
        if (!active) return;
        const done = state;
        const id = cid;
        setStates(previous => new Map(previous).set(id, done));
      }
    }
    void Promise.all([worker(), worker(), worker(), worker()]);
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
