/**
 * Fetch one file from the first copy that serves the publisher's exact bytes.
 *
 * Bytes are hashed (SHA-256) as they stream and written to a sink at the same
 * time; nothing is kept when the digest or size is wrong. A source that serves
 * other bytes is skipped and reported, and the next source is tried. A source
 * that cannot be reached is skipped quietly. Cancelling keeps the partial file
 * and the running hash so the download can resume with an HTTP Range request.
 *
 * The manifest (modelhub.manifest/1) carries one SHA-256 per file and no
 * per-piece hashes, so a bad copy is detected at the end of the file, or as
 * soon as it grows past the expected size.
 */
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import type { BrowserSource } from './sources';

export type Hasher = ReturnType<typeof sha256.create>;

/** Where verified bytes go. */
export interface Sink {
  write(chunk: Uint8Array): Promise<void> | void;
  /** The digest matched: keep the file. */
  finish(): Promise<void> | void;
  /** The bytes were wrong: throw them away. */
  discard(): Promise<void> | void;
  /** Cancelled: keep what was written so far for a resume. */
  suspend(): Promise<void> | void;
}

/** Opens a sink that keeps the first `offset` bytes already written (0 = start over). */
export type SinkFactory = (offset: number) => Promise<Sink>;

/** What a cancelled download leaves behind. */
export interface PartialFile {
  readonly url: string;
  readonly bytes: number;
  readonly hasher: Hasher;
}

export type SkipReason = 'mismatch' | 'unreachable';

export interface Skip {
  readonly source: BrowserSource;
  readonly reason: SkipReason;
}

export interface FetchFileOptions {
  readonly file: { readonly path: string; readonly sizeBytes: number; readonly sha256: string };
  readonly sources: readonly BrowserSource[];
  readonly open: SinkFactory;
  readonly fetch?: typeof globalThis.fetch;
  readonly signal?: AbortSignal;
  /** A partial file from an earlier cancelled attempt. */
  readonly resume?: PartialFile | null;
  readonly onProgress?: (bytes: number) => void;
  readonly onSkip?: (skip: Skip) => void;
}

export type FetchFileResult =
  | { readonly ok: true; readonly source: BrowserSource; readonly sha256: string; readonly skips: Skip[] }
  | { readonly ok: false; readonly skips: Skip[] };

/** Thrown when the signal aborts; carries what is needed to resume. */
export class DownloadCancelled extends Error {
  constructor(readonly partial: PartialFile | null) {
    super('Download cancelled');
    this.name = 'DownloadCancelled';
  }
}

function expected(hex: string): string {
  return hex.trim().replace(/^sha256:/i, '').toLowerCase();
}

function ordered(sources: readonly BrowserSource[], resume: PartialFile | null | undefined): BrowserSource[] {
  if (!resume) return [...sources];
  const first = sources.find(source => source.url === resume.url);
  return first ? [first, ...sources.filter(source => source !== first)] : [...sources];
}

export async function fetchFile(options: FetchFileOptions): Promise<FetchFileResult> {
  const { file, open, signal, onProgress, onSkip } = options;
  const fetcher = options.fetch ?? globalThis.fetch.bind(globalThis);
  const want = expected(file.sha256);
  const skips: Skip[] = [];
  const skip = (source: BrowserSource, reason: SkipReason) => {
    const entry = { source, reason };
    skips.push(entry);
    onSkip?.(entry);
  };
  let resume = options.resume ?? null;

  for (const source of ordered(options.sources, resume)) {
    if (signal?.aborted) throw new DownloadCancelled(resume);
    let offset = 0;
    let hasher: Hasher = sha256.create();
    if (resume && resume.url === source.url && resume.bytes > 0 && resume.bytes <= file.sizeBytes) {
      offset = resume.bytes;
      hasher = resume.hasher;
    }
    resume = null;

    let response: Response;
    try {
      response = await fetcher(source.url, {
        signal,
        headers: offset > 0 ? { Range: `bytes=${offset}-` } : undefined,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
    } catch {
      if (signal?.aborted) throw new DownloadCancelled(offset > 0 ? { url: source.url, bytes: offset, hasher } : null);
      skip(source, 'unreachable');
      continue;
    }
    if (offset > 0 && response.status !== 206) {
      // The server ignored the Range: start this file again from the first byte.
      offset = 0;
      hasher = sha256.create();
    }
    if (!response.ok || !response.body || (offset === 0 && response.status !== 200)) {
      void response.body?.cancel().catch(() => undefined);
      skip(source, 'unreachable');
      continue;
    }

    const sink = await open(offset);
    const reader = response.body.getReader();
    let bytes = offset;
    onProgress?.(bytes);
    let tooLong = false;
    try {
      for (;;) {
        if (signal?.aborted) {
          await reader.cancel().catch(() => undefined);
          break;
        }
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        if (bytes + value.byteLength > file.sizeBytes) {
          tooLong = true;
          await reader.cancel().catch(() => undefined);
          break;
        }
        hasher.update(value);
        await sink.write(value);
        bytes += value.byteLength;
        onProgress?.(bytes);
      }
    } catch {
      if (signal?.aborted) {
        await sink.suspend();
        throw new DownloadCancelled({ url: source.url, bytes, hasher });
      }
      // The connection dropped: keep nothing from this source and move on.
      await sink.discard();
      skip(source, 'unreachable');
      continue;
    }
    if (signal?.aborted) {
      await sink.suspend();
      throw new DownloadCancelled({ url: source.url, bytes, hasher });
    }
    if (tooLong) {
      await sink.discard();
      skip(source, 'mismatch');
      continue;
    }
    if (bytes < file.sizeBytes) {
      // The response ended normally but short: this copy is not the publisher's file.
      await sink.discard();
      skip(source, 'mismatch');
      continue;
    }
    const digest = bytesToHex(hasher.digest());
    if (digest !== want) {
      await sink.discard();
      skip(source, 'mismatch');
      continue;
    }
    await sink.finish();
    return { ok: true, source, sha256: digest, skips };
  }
  return { ok: false, skips };
}
