/**
 * Loads the verified manifests of a list of versions, one at a time, for the
 * "what changed" lines. Manifests are immutable and the hub caches them, so
 * opening the Files and Versions tabs repeatedly costs nothing extra.
 */
import { useEffect, useState } from 'react';
import { useHub, type Commit } from '../../data';
import type { Manifest } from '../../manifest';
import type { VersionManifest } from '../../model/diff';

export type ManifestSlot = { status: 'loading' } | { status: 'ready'; manifest: Manifest } | { status: 'failed' };

export function useVersionManifests(commits: readonly Commit[] | null, enabled = true): ReadonlyMap<string, ManifestSlot> {
  const hub = useHub();
  const key = commits ? commits.map(commit => commit.manifestCID).join('\n') : '';
  const [slots, setSlots] = useState<ReadonlyMap<string, ManifestSlot>>(new Map());
  useEffect(() => {
    if (!commits || !enabled) return;
    let active = true;
    const cids = Array.from(new Set(commits.map(commit => commit.manifestCID)));
    setSlots(new Map(cids.map(cid => [cid, { status: 'loading' } as const])));
    (async () => {
      for (const cid of cids) {
        let slot: ManifestSlot;
        try {
          const result = await hub.manifest(cid);
          slot = result.ok ? { status: 'ready', manifest: result.data.manifest } : { status: 'failed' };
        } catch {
          slot = { status: 'failed' };
        }
        if (!active) return;
        setSlots(previous => new Map(previous).set(cid, slot));
      }
    })();
    return () => { active = false; };
    // `key` stands for `commits`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hub, key, enabled]);
  return slots;
}

/** Oldest-first versions up to and including `upTo` (a 1-based version number). */
export function versionList(commits: readonly Commit[], slots: ReadonlyMap<string, ManifestSlot>, upTo: number): VersionManifest[] | null {
  const oldest = [...commits].sort((a, b) => Number(a.index) - Number(b.index)).filter(commit => Number(commit.index) + 1 <= upTo);
  const list: VersionManifest[] = [];
  for (const commit of oldest) {
    const slot = slots.get(commit.manifestCID);
    if (!slot || slot.status === 'loading') return null;
    list.push({ version: Number(commit.index) + 1, manifest: slot.status === 'ready' ? slot.manifest : null });
  }
  return list;
}
