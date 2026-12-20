/**
 * One checked download of a set of files (a whole build, or one file), with
 * progress, cancel and resume. Downloads live for the browser session: leaving
 * the page and coming back finds the same download, and a cancelled one
 * resumes where it stopped (whole files are kept; the file in progress
 * continues with a Range request when its source allows it).
 */
import { useSyncExternalStore } from 'react';
import { DownloadCancelled, fetchFile, type PartialFile } from './fetchFile';
import { recordFile, recordSource } from './checks';
import type { BrowserSource } from './sources';
import { downloadName, openLink, type Target } from './targets';

export interface PlannedFile {
  readonly path: string;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly sources: readonly BrowserSource[];
}

export type FileStatus = 'waiting' | 'running' | 'match' | 'failed' | 'unchecked';

export type DownloadNotice =
  /** `bad` served wrong bytes; `used` served the right ones (or nothing did). */
  | { readonly kind: 'mismatch'; readonly path: string; readonly bad: string; readonly used: string | null }
  | { readonly kind: 'failed'; readonly path: string }
  | { readonly kind: 'unchecked'; readonly path: string };

export interface DownloadState {
  readonly phase: 'idle' | 'running' | 'paused' | 'done';
  readonly target: Target['kind'] | null;
  readonly folder: string | null;
  readonly totalBytes: number;
  readonly doneBytes: number;
  readonly current: string | null;
  readonly files: readonly { readonly path: string; readonly status: FileStatus; readonly source: string | null }[];
  readonly notices: readonly DownloadNotice[];
}

export interface DownloadDeps {
  readonly fetch?: typeof globalThis.fetch;
  /** Plain link download for files a target cannot check (tests replace it). */
  readonly openLink?: (url: string, name: string) => void;
}

export class Download {
  private state: DownloadState;
  private target: Target | null = null;
  private controller: AbortController | null = null;
  private partial: PartialFile | null = null;
  private partialPath: string | null = null;
  private listeners = new Set<() => void>();

  constructor(readonly files: readonly PlannedFile[], private readonly deps: DownloadDeps = {}) {
    this.state = {
      phase: 'idle', target: null, folder: null,
      totalBytes: files.reduce((sum, file) => sum + file.sizeBytes, 0), doneBytes: 0, current: null,
      files: files.map(file => ({ path: file.path, status: 'waiting', source: null })), notices: [],
    };
  }

  getState = (): DownloadState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private set(patch: Partial<DownloadState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private setFile(index: number, status: FileStatus, source: string | null = null) {
    const files = this.state.files.map((file, i) => (i === index ? { ...file, status, source } : file));
    this.set({ files });
  }

  private notice(notice: DownloadNotice) {
    this.set({ notices: [...this.state.notices, notice] });
  }

  /** Start (or restart after done) writing to `target`. */
  start(target: Target): Promise<void> {
    if (this.state.phase === 'running') return Promise.resolve();
    this.target = target;
    this.partial = null;
    this.partialPath = null;
    this.set({
      target: target.kind, folder: target.name ?? null, notices: [], doneBytes: 0,
      files: this.files.map(file => ({ path: file.path, status: 'waiting' as const, source: null })),
    });
    return this.run();
  }

  /** Continue a paused download on the same target. */
  resume(): Promise<void> {
    if (!this.target || this.state.phase === 'running') return Promise.resolve();
    return this.run();
  }

  cancel(): void {
    this.controller?.abort();
  }

  private finishedBytes(): number {
    return this.files.reduce((sum, file, i) => {
      const status = this.state.files[i].status;
      return status === 'match' || status === 'unchecked' ? sum + file.sizeBytes : sum;
    }, 0);
  }

  private async run(): Promise<void> {
    const target = this.target;
    if (!target) return;
    const controller = new AbortController();
    this.controller = controller;
    this.set({ phase: 'running' });
    const linkOpener = this.deps.openLink ?? openLink;

    for (let i = 0; i < this.files.length; i += 1) {
      const file = this.files[i];
      const status = this.state.files[i].status;
      if (status === 'match' || status === 'unchecked') continue;
      const base = this.finishedBytes();
      this.set({ current: file.path, doneBytes: base });

      if (!target.canCheck(file.sizeBytes)) {
        const first = file.sources[0];
        if (first) linkOpener(first.url, downloadName(file.path));
        this.setFile(i, first ? 'unchecked' : 'failed', first?.label ?? null);
        this.notice({ kind: first ? 'unchecked' : 'failed', path: file.path });
        continue;
      }

      this.setFile(i, 'running');
      const resume = this.partialPath === file.path ? this.partial : null;
      let skippedBad: string[] = [];
      try {
        const result = await fetchFile({
          file, sources: file.sources, open: target.sinkFor(file.path), fetch: this.deps.fetch,
          signal: controller.signal, resume,
          onProgress: bytes => this.set({ doneBytes: base + bytes }),
          onSkip: skip => {
            recordSource(file.sha256, skip.source.url, skip.reason);
            if (skip.reason === 'mismatch') skippedBad = [...skippedBad, skip.source.label];
          },
        });
        this.partial = null;
        this.partialPath = null;
        if (result.ok) {
          recordSource(file.sha256, result.source.url, 'match');
          recordFile(file.sha256, 'match');
          for (const bad of skippedBad) this.notice({ kind: 'mismatch', path: file.path, bad, used: result.source.label });
          this.setFile(i, 'match', result.source.label);
        } else {
          for (const bad of skippedBad) this.notice({ kind: 'mismatch', path: file.path, bad, used: null });
          if (skippedBad.length > 0) recordFile(file.sha256, 'mismatch');
          this.notice({ kind: 'failed', path: file.path });
          this.setFile(i, 'failed');
        }
      } catch (error) {
        if (error instanceof DownloadCancelled) {
          this.partial = error.partial;
          this.partialPath = error.partial ? file.path : null;
          this.setFile(i, 'waiting');
          this.set({ phase: 'paused', current: null, doneBytes: base + (error.partial?.bytes ?? 0) });
          return;
        }
        this.notice({ kind: 'failed', path: file.path });
        this.setFile(i, 'failed');
      }
    }
    this.controller = null;
    this.set({ phase: 'done', current: null, doneBytes: this.finishedBytes() });
  }
}

const sessions = new Map<string, Download>();

/** The session's download for `key` (e.g. manifest CID + build id), created on first use. */
export function sessionDownload(key: string, files: () => readonly PlannedFile[], deps?: DownloadDeps): Download {
  let download = sessions.get(key);
  if (!download) {
    download = new Download(files(), deps);
    sessions.set(key, download);
  }
  return download;
}

/** Drop a finished or unwanted session download so the next start begins fresh. */
export function forgetDownload(key: string): void {
  sessions.delete(key);
}

export function useDownloadState(download: Download): DownloadState {
  return useSyncExternalStore(download.subscribe, download.getState, download.getState);
}
