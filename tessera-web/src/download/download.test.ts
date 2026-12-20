import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCheck, resetChecks } from './checks';
import { DownloadCancelled, fetchFile, type Sink } from './fetchFile';
import { Download, type PlannedFile } from './session';
import { browserSources, type BrowserSource } from './sources';
import { browserTarget, downloadName } from './targets';

const PIECE = 'bafkzcibfxdwns7iyu22q2im7u7vys7i4cwrychpkoagm4gauixoheikjiv4wucizum6a';
const IPFS = 'bafkreigh2akiscaildcqabsyg3dfr6chu3fgpregiymsck7e7aqa4s52zy';
const gateways = { ipfsGatewayUrl: 'https://gateway.example/ipfs/', arweaveGatewayUrl: 'https://arweave.example' };

describe('browser sources', () => {
  it('orders Filecoin retrieval URLs first, then mirrors, then gateways, and leaves out what a page cannot fetch', () => {
    const shard = {
      index: 0, path: 'model.safetensors', sizeBytes: 10, sha256: 'a'.repeat(64),
      sources: [
        { type: 'bittorrent-v1', ref: 'magnet:?xt=urn:btih:abc' },
        { type: 'ipfs', ref: IPFS },
        { type: 'https', ref: 'https://mirror.example/model.safetensors' },
        { type: 'filecoin', ref: PIECE },
        { type: 'https', ref: `https://calib.example/public/${PIECE}` },
        { type: 'https', ref: 'http://insecure.example/x' },
        { type: 'https', ref: `https://calib.example/public/${PIECE}` },
        { type: 'ipfs', ref: PIECE },
      ],
    };
    expect(browserSources(shard, gateways)).toEqual([
      { url: `https://calib.example/public/${PIECE}`, label: 'calib.example', kind: 'filecoin' },
      { url: 'https://mirror.example/model.safetensors', label: 'mirror.example', kind: 'https' },
      { url: `https://gateway.example/ipfs/${IPFS}`, label: 'gateway.example', kind: 'ipfs' },
    ]);
  });
});

const encoder = new TextEncoder();
const GOOD = encoder.encode('the publisher signed exactly these bytes');
const BAD = encoder.encode('the publisher signed exactly these bytez');
const FILE = { path: 'config.json', sizeBytes: GOOD.byteLength, sha256: bytesToHex(sha256(GOOD)) };
const A: BrowserSource = { url: 'https://a.example/f', label: 'a.example', kind: 'filecoin' };
const B: BrowserSource = { url: 'https://b.example/f', label: 'b.example', kind: 'filecoin' };

function body(bytes: Uint8Array, chunk = 8): ReadableStream<Uint8Array> {
  let at = 0;
  return new ReadableStream({
    pull(controller) {
      if (at >= bytes.byteLength) controller.close();
      else { controller.enqueue(bytes.slice(at, at + chunk)); at += chunk; }
    },
  });
}

function serve(map: Record<string, Uint8Array | 'down'>) {
  return vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const bytes = map[String(url)];
    if (!bytes || bytes === 'down') throw new TypeError('Failed to fetch');
    const range = new Headers(init?.headers).get('Range');
    if (range) {
      const from = Number(/bytes=(\d+)-/.exec(range)?.[1] ?? 0);
      return new Response(body(bytes.slice(from)), { status: 206 });
    }
    return new Response(body(bytes), { status: 200 });
  });
}

function memorySink() {
  const log: string[] = [];
  let data: number[] = [];
  const open = vi.fn(async (offset: number): Promise<Sink> => {
    data = data.slice(0, offset);
    return {
      write(chunk) { data.push(...chunk); },
      finish() { log.push('finish'); },
      discard() { log.push('discard'); data = []; },
      suspend() { log.push('suspend'); },
    };
  });
  return { open, log, bytes: () => new Uint8Array(data) };
}

describe('fetchFile', () => {
  it('skips a copy whose bytes do not match and keeps the next good one', async () => {
    const sink = memorySink();
    const skips: string[] = [];
    const result = await fetchFile({
      file: FILE, sources: [A, B], open: sink.open, fetch: serve({ [A.url]: BAD, [B.url]: GOOD }),
      onSkip: skip => skips.push(`${skip.source.label}:${skip.reason}`),
    });
    expect(result).toMatchObject({ ok: true, source: B, sha256: FILE.sha256 });
    expect(skips).toEqual(['a.example:mismatch']);
    expect(sink.log).toEqual(['discard', 'finish']);
    expect(Array.from(sink.bytes())).toEqual(Array.from(GOOD));
  });

  it('treats unreachable, short and oversized copies differently', async () => {
    const long = new Uint8Array([...GOOD, 1, 2, 3]);
    const short = GOOD.slice(0, 10);
    const skips: string[] = [];
    const C: BrowserSource = { ...A, url: 'https://c.example/f', label: 'c.example' };
    const result = await fetchFile({
      file: FILE, sources: [A, B, C], open: memorySink().open,
      fetch: serve({ [A.url]: 'down', [B.url]: long, [C.url]: short }),
      onSkip: skip => skips.push(`${skip.source.label}:${skip.reason}`),
    });
    expect(result.ok).toBe(false);
    expect(skips).toEqual(['a.example:unreachable', 'b.example:mismatch', 'c.example:mismatch']);
  });

  it('skips non-ok responses as unreachable', async () => {
    const fetch = vi.fn(async () => new Response('nope', { status: 500 }));
    const result = await fetchFile({ file: FILE, sources: [A], open: memorySink().open, fetch });
    expect(result).toEqual({ ok: false, skips: [{ source: A, reason: 'unreachable' }] });
  });

  it('resumes a cancelled file with a Range request and still checks the whole file', async () => {
    const sink = memorySink();
    const controller = new AbortController();
    const fetch = serve({ [A.url]: GOOD });
    let partial = null;
    try {
      await fetchFile({
        file: FILE, sources: [A], open: sink.open, fetch, signal: controller.signal,
        onProgress: bytes => { if (bytes >= 16) controller.abort(); },
      });
    } catch (error) {
      expect(error).toBeInstanceOf(DownloadCancelled);
      partial = (error as DownloadCancelled).partial;
    }
    expect(partial).toMatchObject({ url: A.url, bytes: 16 });
    expect(sink.log).toEqual(['suspend']);

    const result = await fetchFile({ file: FILE, sources: [B, A], open: sink.open, fetch, resume: partial });
    expect(result.ok).toBe(true);
    expect(new Headers(fetch.mock.calls[1][1]?.headers).get('Range')).toBe('bytes=16-');
    expect(sink.open).toHaveBeenLastCalledWith(16);
    expect(Array.from(sink.bytes())).toEqual(Array.from(GOOD));
  });

  it('starts over when the server ignores the Range', async () => {
    const sink = memorySink();
    const fetch = vi.fn(async () => new Response(body(GOOD), { status: 200 }));
    const hasher = sha256.create().update(GOOD.slice(0, 16));
    const result = await fetchFile({ file: FILE, sources: [A], open: sink.open, fetch, resume: { url: A.url, bytes: 16, hasher } });
    expect(result.ok).toBe(true);
    expect(sink.open).toHaveBeenCalledWith(0);
    expect(Array.from(sink.bytes())).toEqual(Array.from(GOOD));
  });
});

describe('download session', () => {
  afterEach(() => resetChecks());

  it('reports the bad copy in plain terms, saves the good one and remembers the check', async () => {
    const saved: { name: string; size: number }[] = [];
    const planned: PlannedFile[] = [{ ...FILE, sources: [A, B] }];
    const download = new Download(planned, { fetch: serve({ [A.url]: BAD, [B.url]: GOOD }) });
    await download.start(browserTarget((blob, name) => saved.push({ name, size: blob.size })));
    const state = download.getState();
    expect(state.phase).toBe('done');
    expect(state.files).toEqual([{ path: 'config.json', status: 'match', source: 'b.example' }]);
    expect(state.notices).toEqual([{ kind: 'mismatch', path: 'config.json', bad: 'a.example', used: 'b.example' }]);
    expect(saved).toEqual([{ name: 'config.json', size: GOOD.byteLength }]);
    expect(getCheck(FILE.sha256).result).toBe('match');
    expect(getCheck(FILE.sha256).sources.get(A.url)).toBe('mismatch');
  });

  it('marks a file failed when no copy matches', async () => {
    const download = new Download([{ ...FILE, sources: [A] }], { fetch: serve({ [A.url]: BAD }) });
    await download.start(browserTarget(() => undefined));
    expect(download.getState().files[0].status).toBe('failed');
    expect(download.getState().notices.map(n => n.kind)).toEqual(['mismatch', 'failed']);
    expect(getCheck(FILE.sha256).result).toBe('mismatch');
  });

  it('hands files too big to check to the browser as plain links', async () => {
    const links: string[] = [];
    const big: PlannedFile = { path: 'weights/model.bin', sizeBytes: 600_000_000, sha256: 'b'.repeat(64), sources: [A] };
    const download = new Download([big], { openLink: (url, name) => links.push(`${url} ${name}`) });
    await download.start(browserTarget());
    expect(links).toEqual([`${A.url} weights__model.bin`]);
    expect(download.getState().notices).toEqual([{ kind: 'unchecked', path: 'weights/model.bin' }]);
    expect(downloadName('a/b/c')).toBe('a__b__c');
  });
});
