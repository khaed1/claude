import { base16, base16upper } from 'multiformats/bases/base16';
import { base32, base32upper } from 'multiformats/bases/base32';
import { base36, base36upper } from 'multiformats/bases/base36';
import { base58btc } from 'multiformats/bases/base58';
import { base64url } from 'multiformats/bases/base64';
import { CID } from 'multiformats/cid';
import { sha256 } from '@noble/hashes/sha2.js';
import { ArweaveVerifyError, fetchVerifiedArweaveData, type ArweaveVerifyErrorCode } from '../arweave';
import { contentKey, type Cache } from '../cache';
import { fetchVerifiedIpfsFile, IpfsVerifyError, type IpfsVerifyCode } from '../ipfs';
import {
  MAX_MANIFEST_BYTES, ManifestError, parseImmutableId, parseManifestBytes, readmeText,
  type ImmutableId, type Manifest,
} from '../manifest';
import type { Settings } from '../settings';

export const CONTENT_VERIFIER_REVISION = 1;

export interface ContentOptions {
  settings: Pick<Settings, 'ipfsGatewayUrl' | 'arweaveGatewayUrl'>;
  cache: Pick<Cache, 'set'> & Partial<Pick<Cache, 'get'>>;
  fetch?: typeof globalThis.fetch;
}

export type ContentSuccess = {
  ok: true;
  identifier: ImmutableId;
  /** `cache`: bytes kept from an earlier visit, hashed again against the CID before use. */
  retrieval: 'gateway' | 'cache';
  verification: 'verified';
  manifest: Manifest;
  readme: { status: 'verified'; text: string } | { status: 'absent' | 'unavailable' };
};

export type ContentError = {
  ok: false;
  code: IpfsVerifyCode | ArweaveVerifyErrorCode | 'INVALID_MANIFEST' | 'README_INTEGRITY' | 'TIMEOUT';
  message: string;
};

export type ContentResult = ContentSuccess | ContentError;
export type ContentLoader = (manifestCID: string, signal?: AbortSignal) => Promise<ContentResult>;

const bases = base16.decoder.or(base16upper.decoder).or(base32.decoder).or(base32upper.decoder)
  .or(base36.decoder).or(base36upper.decoder).or(base58btc.decoder).or(base64url.decoder);

function canonicalId(input: string): ImmutableId {
  const identifier = parseImmutableId(input);
  if (identifier.kind === 'arweave' || identifier.id.startsWith('Qm')) return identifier;
  // Normalize CIDv1 multibase aliases for both the gateway and the metadata key.
  return { kind: 'ipfs', id: CID.decode(bases.decode(identifier.id)).toString() };
}

function cancelled(): ContentError {
  return { ok: false, code: 'ABORTED', message: 'Manifest load cancelled' };
}

// IndexedDB writes cannot be cancelled. Bound the wait even when the caller
// supplied no signal, and handle late failures after the caller has left.
function waitForMetadata(write: Promise<void>, signal?: AbortSignal): Promise<void> {
  return new Promise<void>(resolve => {
    function finish() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', finish);
      resolve();
    }
    const timer = setTimeout(finish, 1_000);
    if (signal?.aborted) finish();
    else signal?.addEventListener('abort', finish, { once: true });
    void write.then(finish, finish);
  });
}

const RAW_CODEC = 0x55;
const SHA2_256 = 0x12;

/** Where the bytes of a raw SHA-256 manifest are kept between visits. */
export function bytesKey(id: string): string {
  return contentKey('ipfs-bytes', id, CONTENT_VERIFIER_REVISION);
}

/**
 * Bytes kept from an earlier visit, only when the CID is a raw SHA-256 block
 * and the bytes still hash to it. The CID is the proof, so nothing else is trusted.
 */
async function keptBytes(cache: ContentOptions['cache'], id: string): Promise<Uint8Array | null> {
  if (!cache.get) return null;
  let cid: CID;
  try { cid = CID.parse(id); } catch { return null; }
  if (cid.code !== RAW_CODEC || cid.multihash.code !== SHA2_256) return null;
  try {
    const kept = await cache.get<unknown>(bytesKey(id));
    if (!(kept instanceof Uint8Array) || kept.byteLength > MAX_MANIFEST_BYTES) return null;
    const digest = sha256(kept);
    const want = cid.multihash.digest;
    if (digest.length !== want.length || digest.some((byte, i) => byte !== want[i])) return null;
    return kept;
  } catch {
    return null;
  }
}

/**
 * Every load is verified. A raw SHA-256 manifest kept from an earlier visit is hashed
 * again against its CID and used without the gateway; anything else is fetched and proved.
 * Metadata in the caller's IndexedDB cache contains no proof and is never used to render.
 * Metadata writes are best effort and may finish after the loader returns.
 * ABORTED denotes caller cancellation. Verifier deadlines return TIMEOUT.
 */
export function createContentLoader({ settings, cache, fetch }: ContentOptions): ContentLoader {
  return async (input, signal) => {
    if (signal?.aborted) return cancelled();
    let identifier: ImmutableId;
    try {
      identifier = canonicalId(input);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Invalid immutable identifier';
      // parseImmutableId rejects some codecs and hash functions before the CAR verifier.
      const unsupported = /^(CID codec |multihash function )/.test(message);
      return { ok: false, code: unsupported ? 'UNSUPPORTED_CID' : 'INVALID_IDENTIFIER', message };
    }

    const { kind, id } = identifier;
    const options = { maxBytes: MAX_MANIFEST_BYTES, signal, fetch };
    try {
      const kept = kind === 'ipfs' ? await keptBytes(cache, id) : null;
      if (signal?.aborted) return cancelled();
      const bytes = kept ?? (kind === 'ipfs'
        ? await fetchVerifiedIpfsFile({ ...options, cid: id, gatewayUrl: settings.ipfsGatewayUrl })
        : await fetchVerifiedArweaveData({ ...options, id, gatewayUrl: settings.arweaveGatewayUrl }));
      if (signal?.aborted) return cancelled();

      const manifest = parseManifestBytes(bytes);
      const text = readmeText(manifest);
      if (manifest.readme?.content !== undefined && text === undefined) {
        return { ok: false, code: 'README_INTEGRITY', message: 'Embedded README failed SHA-256 verification' };
      }

      // A file proof authenticates no siblings. Never resolve a relative path against the app or gateway.
      const readme: ContentSuccess['readme'] = text !== undefined
        ? { status: 'verified', text }
        : { status: manifest.readme ? 'unavailable' : 'absent' };
      try {
        const write = cache.set(contentKey(kind, id, CONTENT_VERIFIER_REVISION), {
          kind, id, schema: manifest.schema, sizeBytes: bytes.byteLength,
          readmeStatus: readme.status, verifiedAt: Date.now(),
        });
        await waitForMetadata(write, signal);
        if (!kept && kind === 'ipfs' && cache.get) void cache.set(bytesKey(id), bytes).catch(() => undefined);
      } catch {
        // A closed or unavailable metadata store does not invalidate fresh proof.
      }
      if (signal?.aborted) return cancelled();
      return { ok: true, identifier, retrieval: kept ? 'cache' : 'gateway', verification: 'verified', manifest, readme };
    } catch (error) {
      if (signal?.aborted) return cancelled();
      if (error instanceof ManifestError) {
        return { ok: false, code: 'INVALID_MANIFEST', message: error.message };
      }
      if (error instanceof IpfsVerifyError || error instanceof ArweaveVerifyError) {
        if (error.code === 'ABORTED') {
          return { ok: false, code: 'TIMEOUT', message: 'Manifest retrieval timed out' };
        }
        if (error.code === 'UNSUPPORTED_CID') {
          return { ok: false, code: error.code, message: 'Only raw and DAG-PB SHA-256 CIDs are supported' };
        }
        return { ok: false, code: error.code, message: error.message };
      }
      return { ok: false, code: 'TRANSPORT', message: 'Could not retrieve verified manifest' };
    }
  };
}
