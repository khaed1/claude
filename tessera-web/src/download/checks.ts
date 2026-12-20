/**
 * What this browser tab has checked so far, keyed by the publisher's SHA-256:
 * files downloaded and checked, and the copies each source served (matching
 * or not). A local file checked with "Check your copy" is not recorded: it
 * says nothing about the published copies. Kept in memory for the session
 * only; nothing is stored or sent anywhere.
 */
import { useSyncExternalStore } from 'react';

export type CopyResult = 'match' | 'mismatch' | 'unreachable';

export interface FileCheck {
  /** Overall result for this fingerprint in this session. */
  readonly result: 'match' | 'mismatch' | null;
  /** How the result was reached last. */
  readonly how: 'download' | 'sources' | null;
  /** Per source URL: what that copy turned out to be. */
  readonly sources: ReadonlyMap<string, CopyResult>;
}

const EMPTY: FileCheck = { result: null, how: null, sources: new Map() };
const checks = new Map<string, FileCheck>();
const listeners = new Set<() => void>();
let version = 0;

function key(sha256: string): string {
  return sha256.trim().replace(/^sha256:/i, '').toLowerCase();
}

function emit() {
  version += 1;
  for (const listener of listeners) listener();
}

export function getCheck(sha256: string): FileCheck {
  return checks.get(key(sha256)) ?? EMPTY;
}

/** Record what a source served for this fingerprint. */
export function recordSource(sha256: string, url: string, result: CopyResult): void {
  const current = getCheck(sha256);
  const sources = new Map(current.sources).set(url, result);
  const overall = result === 'match' ? 'match' : current.result;
  checks.set(key(sha256), { result: overall, how: result === 'match' ? 'sources' : current.how, sources });
  emit();
}

/** Record the result of a finished download: the file matched, or no copy did. */
export function recordFile(sha256: string, result: 'match' | 'mismatch'): void {
  const current = getCheck(sha256);
  checks.set(key(sha256), { ...current, result: current.result === 'match' ? 'match' : result, how: 'download' });
  emit();
}

/** Forget everything (tests). */
export function resetChecks(): void {
  checks.clear();
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-render when any check changes; returns the check for `sha256`. */
export function useCheck(sha256: string): FileCheck {
  useSyncExternalStore(subscribe, () => version, () => 0);
  return getCheck(sha256);
}

/** Re-render on any change (for tables). */
export function useChecksVersion(): number {
  return useSyncExternalStore(subscribe, () => version, () => 0);
}
