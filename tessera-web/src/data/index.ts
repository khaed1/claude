import { createPublicClient, http, parseAbiItem, zeroHash, type Address, type Hex, type Transport } from 'viem';
import { cached, chainKey, type Cache } from '../cache';
import { createRegistryReader } from '../chain/registry';
import {
  createReputationReader, groupByRegistry, type Attestation, type Benchmark,
  type ReputationPage, type ReputationPageRequest,
} from '../chain/reputation';
import { createStakingReader, type StakingSnapshot } from '../chain/staking';
import type { ContentError, ContentLoader, ContentResult, ContentSuccess } from '../content';
import type { Settings } from '../settings';

export { HubProvider, useHub, useLoad, type LoadState } from './hooks';
export type { ContentResult, ContentSuccess, StakingSnapshot };

type Registry = ReturnType<typeof createRegistryReader>;
export type Repo = NonNullable<Awaited<ReturnType<Registry['getRepo']>>>;
export type Commit = NonNullable<Awaited<ReturnType<Registry['getCommit']>>>;

export type HubError = ContentError | {
  code: 'NOT_FOUND' | 'INVALID_INPUT' | 'READ_FAILED';
  message: string;
};
export type HubResult<T> = { ok: true; data: T } | { ok: false; error: HubError };

export interface RepoRef {
  repoId: Hex;
  slug: string;
  repo: Repo;
}

export interface RepoRow extends RepoRef {
  head: Commit | null;
  /** Null only for an empty repository. A failed verification stays on its row. */
  manifest: ContentResult | null;
}

/**
 * A repository as listed: the registry record and its head commit, without the
 * manifest. Lists load manifests separately (hub.manifest) so rows can show
 * before any gateway answers.
 */
export interface RepoSummary extends RepoRef {
  head: Commit | null;
  /** The base repository's slug for derivatives; null for BASE or when it can't be read. */
  baseSlug: string | null;
}

export interface SummaryPage {
  total: bigint;
  rows: RepoSummary[];
}

export interface CommitRow extends RepoRef {
  /** The requested revision, even if the repository now has a different head. */
  commit: Commit;
  manifest: ContentResult;
}

export interface RepoPage {
  total: bigint;
  rows: RepoRow[];
}

export interface Lineage {
  ancestors: RepoRef[];
  derivatives: RepoRef[];
}

export interface ReputationGroup {
  identityRegistry: Address;
  attestations: Attestation[];
  benchmarks: Benchmark[];
}

export interface Reputation {
  groups: ReputationGroup[];
  /** Zero-based indexes in each on-chain list that could not be read. */
  failed: { attestations: number[]; benchmarks: number[] };
}

type Read<T> = Promise<HubResult<T>>;
export interface Hub {
  /** Zero-based. As in the registry, a single page contains at most 100 rows. */
  repos(offset: number | bigint, limit: number | bigint): Read<RepoPage>;
  repo(repoId: Hex): Read<RepoRow>;
  /** Registry records and head commits, no manifests. At most 100 rows per page. */
  summaries(offset: number | bigint, limit: number | bigint): Read<SummaryPage>;
  summary(repoId: Hex): Read<RepoSummary>;
  bySlug(slug: string): Read<RepoRow>;
  byCommit(hash: Hex): Read<CommitRow>;
  history(repoId: Hex): Read<Commit[]>;
  lineage(repoId: Hex): Read<Lineage>;
  manifest(manifestCID: string): Read<ContentSuccess>;
  reputation(commitHash: Hex): Read<Reputation>;
  staking(): Read<StakingSnapshot>;
  /**
   * Where the registry recorded a commit: its block and transaction. Reads two
   * or three blocks near the commit's timestamp and that block's CommitPushed
   * log. Opened on demand (Show proof), never on page load.
   */
  record(commit: Pick<Commit, 'repoId' | 'commitHash' | 'timestamp'>): Read<RegistryRecord>;
}

export interface RegistryRecord {
  blockNumber: bigint;
  transactionHash: Hex;
}

export interface HubOptions {
  settings: Settings;
  cache: Cache;
  transport?: Transport;
  fetch?: typeof globalThis.fetch;
}

const COMMIT_PUSHED = parseAbiItem(
  'event CommitPushed(bytes32 indexed repoId, bytes32 indexed commitHash, bytes32 indexed parentHash, address author, uint64 index, uint64 timestamp, string manifestCID, string changelogURI)',
);

class ReadError extends Error {
  constructor(readonly code: 'NOT_FOUND' | 'INVALID_INPUT', message: string) {
    super(message);
  }
}

async function read<T>(load: () => Promise<T>): Read<T> {
  try {
    return { ok: true, data: await load() };
  } catch (error) {
    if (error instanceof ReadError) {
      return { ok: false, error: { code: error.code, message: error.message } };
    }
    return { ok: false, error: { code: 'READ_FAILED', message: 'Could not load hub data. Try again.' } };
  }
}

function required<T>(value: T | null, label: string): T {
  if (value === null) throw new ReadError('NOT_FOUND', label + ' not found');
  return value;
}

function bytes32(value: Hex): Hex {
  if (!/^0x[0-9a-fA-F]{64}$/.test(value)) throw new ReadError('INVALID_INPUT', 'Expected a bytes32 identifier');
  return value.toLowerCase() as Hex;
}

function pageNumber(value: number | bigint) {
  if ((typeof value === 'number' && !Number.isSafeInteger(value)) || value < 0 || value >= 2n ** 256n) {
    throw new ReadError('INVALID_INPUT', 'Invalid page offset or limit');
  }
  return BigInt(value);
}

// Bound concurrent gateway and RPC requests while retaining registry order.
const ROW_GROUP = 20;

async function mapRows<T, R>(items: readonly T[], load: (item: T) => Promise<R>): Promise<R[]> {
  const rows: R[] = [];
  // The RPC transport batches calls, so a larger group costs few requests.
  for (let i = 0; i < items.length; i += ROW_GROUP) {
    rows.push(...await Promise.all(items.slice(i, i + ROW_GROUP).map(load)));
  }
  return rows;
}

async function records<T>(page: (request: ReputationPageRequest) => Promise<ReputationPage<T>>) {
  const items: T[] = [];
  const failed: number[] = [];
  const limit = 100;
  const first = await page({ offset: 0, limit });
  if (first.total > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Unsafe record count');
  for (let offset = 0; offset < first.total; offset += limit) {
    const next = offset === 0 ? first : await page({ offset, limit: Math.min(limit, Number(first.total) - offset) });
    items.push(...next.items);
    failed.push(...next.failed);
  }
  return { items, failed };
}

export function createHub({ settings, cache, transport, fetch }: HubOptions): Hub {
  const client = createPublicClient({ chain: settings.chain, transport: transport ?? http(settings.rpcUrl, { batch: { batchSize: 20, wait: 16 } }) });
  const address = settings.modelRegistryAddress;
  const registry = createRegistryReader({ client, address });
  const adapter = createReputationReader({ client, address: settings.agentReputationAdapterAddress });
  const staking = createStakingReader({ client, address: settings.securityStakingAddress });

  // The verifier (CAR and DAG-PB proofs, Arweave, manifest parsing) is its own
  // chunk, fetched on the first manifest load. Nothing is trusted until it has
  // run: a chunk that fails to load is an unverified manifest, retried next call.
  let verifier: Promise<ContentLoader> | undefined;
  const content: ContentLoader = async (manifestCID, signal) => {
    let load: ContentLoader;
    try {
      verifier ??= import('../content').then(module => module.createContentLoader({ settings, cache, fetch }));
      load = await verifier;
    } catch {
      verifier = undefined;
      return { ok: false, code: 'TRANSPORT', message: 'Could not load the verification code' };
    }
    return load(manifestCID, signal);
  };

  // Revalidate mutable reads after one Sepolia slot. Never present stale fallback
  // values as current ownership, reputation or staking data.
  async function chain<T>(contract: Address, name: string, args: unknown[], load: () => Promise<T>,
    immutable = false): Promise<T> {
    const key = chainKey({ chainId: settings.chainId, address: contract, functionName: 'hub.v1.' + name, args });
    const result = await cached(cache, key, { immutable, maxAgeMs: 12_000 }, load);
    if (!result.fresh) throw result.error;
    return result.value;
  }

  const getRepo = (id: Hex) => chain(address, 'getRepo', [id],
    async () => required(await registry.getRepo(id), 'Repository'));
  async function getCommit(hash: Hex, expectedRepo?: Hex): Promise<Commit> {
    // Check the key before persisting an immutable entry. Repository membership
    // is specific to the caller and must also be checked on cache hits.
    const commit = await chain(address, 'getCommit.v2', [hash], async () => {
      const value = required(await registry.getCommit(hash), 'Commit');
      if (value.commitHash !== hash) throw new Error('Unexpected commit hash');
      return value;
    }, true);
    if (expectedRepo !== undefined && commit.repoId !== expectedRepo) {
      throw new Error('Commit belongs to another repository');
    }
    return commit;
  }
  const getSlug = (id: Hex) => chain(address, 'slugOf', [id],
    async () => required(await registry.slugOf(id), 'Slug'));
  const headOf = (id: Hex) => chain(address, 'headOf', [id], () => registry.headOf(id));

  async function reference(repoId: Hex): Promise<RepoRef> {
    const [repo, slug] = await Promise.all([getRepo(repoId), getSlug(repoId)]);
    return { repoId, repo, slug };
  }

  async function row(repoId: Hex): Promise<RepoRow> {
    const ref = await reference(repoId);
    const hash = await headOf(repoId);
    const head = hash === zeroHash ? null : await getCommit(hash, repoId);
    return { ...ref, head, manifest: head && await content(head.manifestCID) };
  }

  async function summaryRow(repoId: Hex): Promise<RepoSummary> {
    const ref = await reference(repoId);
    const hash = await headOf(repoId);
    const head = hash === zeroHash ? null : await getCommit(hash, repoId);
    let baseSlug: string | null = null;
    if (ref.repo.baseRepoId !== zeroHash) {
      try {
        baseSlug = await getSlug(ref.repo.baseRepoId);
      } catch {
        baseSlug = null;
      }
    }
    return { ...ref, head, baseSlug };
  }

  return {
    summaries: (offset, limit) => read(async () => {
      const start = pageNumber(offset);
      const size = pageNumber(limit);
      const total = await chain(address, 'repoCount', [], registry.repoCount);
      if (!size || start >= total) return { total, rows: [] };
      const ids = await chain(address, 'repoIdsPage', [start, size], () => registry.repoIdsPage(start, size));
      return { total, rows: await mapRows(ids, summaryRow) };
    }),
    summary: id => read(() => summaryRow(bytes32(id))),
    repos: (offset, limit) => read(async () => {
      const start = pageNumber(offset);
      const size = pageNumber(limit);
      const total = await chain(address, 'repoCount', [], registry.repoCount);
      if (!size || start >= total) return { total, rows: [] };
      const ids = await chain(address, 'repoIdsPage', [start, size], () => registry.repoIdsPage(start, size));
      return { total, rows: await mapRows(ids, row) };
    }),
    repo: id => read(() => row(bytes32(id))),
    bySlug: slug => read(async () => {
      const id = await chain(address, 'repoIdOf', [slug], async () => {
        const found = await registry.repoIdOf(slug);
        return required(found === zeroHash ? null : found, 'Repository');
      });
      return row(id);
    }),
    byCommit: hash => read(async () => {
      const commit = await getCommit(bytes32(hash));
      const ref = await reference(commit.repoId);
      return { ...ref, commit, manifest: await content(commit.manifestCID) };
    }),
    history: repoId => read(async () => {
      const id = bytes32(repoId);
      await getRepo(id);
      // Cache individual commits so each push doesn't store a second copy
      // of the entire history. Reuse revisions opened via repo or byCommit.
      const history: Commit[] = [];
      const seen = new Set<Hex>();
      let hash = await headOf(id);
      while (hash !== zeroHash) {
        if (seen.has(hash)) throw new Error('Registry cycle detected');
        seen.add(hash);
        const commit = await getCommit(hash, id);
        history.push(commit);
        hash = commit.parentHash;
      }
      return history;
    }),
    lineage: repoId => read(async () => {
      const id = bytes32(repoId);
      const parents = await chain(address, 'ancestors', [id], async () =>
        required(await registry.ancestors(id), 'Repository'));
      const children = await chain(address, 'derivatives', [id], async () =>
        required(await registry.allDerivatives(id), 'Repository'));
      const ancestors = await mapRows(parents, async parent => ({ ...parent, slug: await getSlug(parent.repoId) }));
      return { ancestors, derivatives: await mapRows(children, reference) };
    }),
    async manifest(cid) {
      const result = await content(cid);
      return result.ok ? { ok: true, data: result } : { ok: false, error: result };
    },
    reputation: commitHash => read(async () => {
      const hash = bytes32(commitHash);
      return chain(settings.agentReputationAdapterAddress, 'reputation', [hash], async () => {
        const [a, b] = await Promise.all([
          records(page => adapter.attestationsOf(hash, page)),
          records(page => adapter.benchmarksOf(hash, page)),
        ]);
        const attestations = groupByRegistry(a.items);
        const benchmarks = groupByRegistry(b.items);
        const groups = Array.from(new Set([...attestations.keys(), ...benchmarks.keys()]), key => ({
          identityRegistry: key as Address,
          attestations: attestations.get(key) ?? [],
          benchmarks: benchmarks.get(key) ?? [],
        }));
        return { groups, failed: { attestations: a.failed, benchmarks: b.failed } };
      });
    }),
    staking: () => read(() => chain(staking.address, 'snapshot', [], () => staking.snapshot())),
    record: commit => read(async () => {
      const hash = bytes32(commit.commitHash);
      const repoId = bytes32(commit.repoId);
      return chain(address, 'record', [hash], async () => {
        const target = BigInt(commit.timestamp);
        // Slots are 12 s apart; empty slots only make blocks rarer, so a few
        // corrections from the latest block land on the block with this timestamp.
        const latest = await client.getBlock();
        let guess = latest.number - (latest.timestamp - target) / 12n;
        for (let i = 0; i < 8; i += 1) {
          if (guess > latest.number) guess = latest.number;
          if (guess < 0n) guess = 0n;
          const block = await client.getBlock({ blockNumber: guess });
          const step = (target - block.timestamp) / 12n;
          if (block.timestamp === target) break;
          guess += step === 0n ? (target > block.timestamp ? 1n : -1n) : step;
        }
        const logs = await client.getLogs({
          address, event: COMMIT_PUSHED,
          args: { repoId, commitHash: hash }, fromBlock: guess - 8n > 0n ? guess - 8n : 0n, toBlock: guess + 8n,
        });
        const log = logs.find(entry => entry.transactionHash && entry.blockNumber !== null);
        if (!log?.transactionHash || log.blockNumber === null) throw new ReadError('NOT_FOUND', 'Registry record not found');
        return { blockNumber: log.blockNumber, transactionHash: log.transactionHash };
      }, true);
    }),
  };
}
