/**
 * Which copies of a file a web page can actually fetch, best first.
 *
 * Measured from a page served by `vite preview` in Chromium (December 2026):
 *  - Filecoin storage providers' retrieval URLs (`https://calib.ezpdpz.net/public/<pieceCID>`,
 *    `calib2.ezpdpz.net`) answer GET and single Range requests with
 *    `Access-Control-Allow-Origin: *`. They serve the exact file bytes.
 *  - `gateway.pinata.cloud/ipfs/<cid>` answers with CORS and Range for IPFS CIDs.
 *    A Filecoin piece CID is not an IPFS CID and is not served there.
 *  - BitTorrent peers speak TCP/uTP, which a page cannot open; magnet links go
 *    to a torrent client instead.
 * Every byte is checked against the publisher's SHA-256 whichever source
 * served it, so ordering is about speed and reliability, not trust.
 */
import { CID } from 'multiformats/cid';
import { isArweaveId, isIpfsCid } from '../files/sources';
import { safeHref } from '../files/safety';
import type { FileShard, GatewayConfig } from '../files/types';

export type BrowserSourceKind = 'filecoin' | 'https' | 'ipfs' | 'arweave';

export interface BrowserSource {
  /** Absolute https: URL the page fetches. */
  readonly url: string;
  /** Short name people see: the host name. */
  readonly label: string;
  /** Which network this copy belongs to. A provider's retrieval URL counts as Filecoin. */
  readonly kind: BrowserSourceKind;
}

/** Lower = tried earlier. */
const RANK: Record<BrowserSourceKind, number> = { filecoin: 0, https: 1, ipfs: 2, arweave: 3 };

function host(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function pieceCids(shard: FileShard): string[] {
  return shard.sources.filter(source => source.type === 'filecoin').map(source => source.ref.trim()).filter(Boolean);
}

function gatewayBase(url: string): string | null {
  const safe = safeHref(url);
  if (!safe || safe.startsWith('magnet:')) return null;
  return safe.endsWith('/') ? safe : `${safe}/`;
}

function ipfsCid(ref: string): string | null {
  const body = ref.trim().replace(/^ipfs:\/\//, '').replace(/^\/ipfs\//, '');
  if (body.includes('/') || !isIpfsCid(body)) return null;
  try {
    // Piece CIDs (fil-commitment codecs) parse as CIDs but are not IPFS content.
    const cid = CID.parse(body.toLowerCase().startsWith('b') ? body.toLowerCase() : body);
    if (cid.code !== 0x55 && cid.code !== 0x70) return null;
    // Piece CID v2 is raw + fr32-sha256-trunc254-padbintree (0x1011): Filecoin, not IPFS.
    if (cid.multihash.code === 0x1011 || cid.multihash.code === 0x1012) return null;
  } catch {
    return null;
  }
  return body;
}

/**
 * The fetchable copies of one file, best first: Filecoin providers' HTTPS
 * retrieval URLs, other HTTPS mirrors, an IPFS gateway, an Arweave gateway.
 * BitTorrent, bare Filecoin piece CIDs and unknown source types are left out.
 * Duplicate URLs are dropped.
 */
export function browserSources(shard: FileShard, gateways: GatewayConfig): BrowserSource[] {
  const pieces = pieceCids(shard);
  const out: BrowserSource[] = [];
  const seen = new Set<string>();
  const add = (url: string | null, kind: BrowserSourceKind) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push({ url, label: host(url), kind });
  };
  for (const source of shard.sources) {
    const ref = typeof source.ref === 'string' ? source.ref.trim() : '';
    if (source.type === 'https') {
      const url = /^https:\/\//i.test(ref) ? safeHref(ref) : null;
      if (!url) continue;
      const path = new URL(url).pathname;
      add(url, pieces.some(piece => path.includes(piece)) ? 'filecoin' : 'https');
    } else if (source.type === 'ipfs') {
      const base = gatewayBase(gateways.ipfsGatewayUrl);
      const cid = ipfsCid(ref);
      if (base && cid) add(safeHref(`${base}${cid}`), 'ipfs');
    } else if (source.type === 'arweave') {
      const base = gatewayBase(gateways.arweaveGatewayUrl);
      const id = ref.replace(/^ar:\/\//, '');
      if (base && isArweaveId(id)) add(safeHref(`${base}${id}`), 'arweave');
    }
  }
  return out
    .map((source, order) => ({ source, order }))
    .sort((a, b) => RANK[a.source.kind] - RANK[b.source.kind] || a.order - b.order)
    .map(entry => entry.source);
}

/** The provider retrieval URL hosts that serve a given piece CID of this file. */
export function retrievalHostsFor(shard: FileShard, pieceCid: string): string[] {
  return shard.sources
    .filter(source => source.type === 'https' && source.ref.includes(pieceCid))
    .map(source => host(source.ref));
}
