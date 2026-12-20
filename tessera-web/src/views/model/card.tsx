/**
 * Model card tab (Model.dc.html): the verified README on the left; Get it,
 * Where it lives, Model tree and (when there are signed results) Evaluations
 * on the right.
 */
import { useState } from 'react';
import type { Hex } from 'viem';
import { useLoad, type RepoRef } from '../../data';
import type { ManifestBuild } from '../../manifest';
import { settings } from '../../settings';
import { formatRoute, hasFrontMatter, Markdown, modelHref, NETWORKS, stripFrontMatter, type Network } from '../../ui';
import { AvailStrip, Icon, SlugName } from '../../components/kit';
import { NETWORK_LABELS, relationOf } from '../../model/present';
import { browserSources } from '../../download/sources';
import { GetIt } from './getit';
import type { ModelContext } from './context';

const gateways = { ipfsGatewayUrl: settings.ipfsGatewayUrl, arweaveGatewayUrl: settings.arweaveGatewayUrl };

export interface NetworkRow {
  readonly network: Network;
  readonly stored: boolean;
  readonly detail: string;
  readonly count: string;
  /** The network a browser download uses first. */
  readonly live: boolean;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** One row per network, in strip order, for one build. Says only what the manifest lists. */
export function whereItLives(build: ManifestBuild): NetworkRow[] {
  const files = build.shards.length;
  const count = (type: (t: string) => boolean) => build.shards.filter(shard => shard.sources.some(s => type(s.type))).length;
  const hosts = (kind: 'filecoin' | 'https') => new Set(build.shards.flatMap(shard =>
    browserSources(shard, gateways).filter(source => (kind === 'https' ? true : source.kind === kind)).map(source => source.label)));
  const first = browserSources(build.shards[0] ?? { index: 0, path: '', sizeBytes: 0, sha256: '', sources: [] }, gateways)[0]?.kind;
  const liveNetwork: Network | null = first === 'filecoin' ? 'filecoin' : first === 'https' ? 'https' : first === 'ipfs' ? 'ipfs' : first === 'arweave' ? 'arweave' : null;
  const torrent = Boolean(build.bittorrent?.infoHash || build.bittorrent?.infoHashV2) || count(t => t.startsWith('bittorrent')) > 0;
  const filecoin = count(t => t === 'filecoin');
  const arweave = count(t => t === 'arweave');
  const ipfs = count(t => t === 'ipfs');
  const https = count(t => t === 'https');
  const partial = (n: number) => (n < files ? ` · ${n} of ${files} files` : '');
  const fcHosts = hosts('filecoin');
  const httpsHosts = hosts('https');
  const rows: Record<Network, Omit<NetworkRow, 'network' | 'live'>> = {
    bittorrent: torrent
      ? { stored: true, detail: 'Open the magnet link in a torrent client', count: 'Torrent' }
      : { stored: false, detail: 'No torrent for this build', count: 'Not stored' },
    filecoin: filecoin
      ? { stored: true, detail: `Kept by storage providers${partial(filecoin)}`, count: fcHosts.size > 1 ? `${fcHosts.size} copies` : 'Stored' }
      : { stored: false, detail: 'No storage deal listed', count: 'Not stored' },
    arweave: arweave
      ? { stored: true, detail: `Permanent copy${partial(arweave)}`, count: 'Stored' }
      : { stored: false, detail: '', count: 'Not stored' },
    ipfs: ipfs
      ? { stored: true, detail: `Content-addressed copy${partial(ipfs)}`, count: plural(ipfs, 'file') }
      : { stored: false, detail: 'No IPFS address listed', count: 'Not stored' },
    https: https
      ? { stored: true, detail: `Plain download${partial(https)}`, count: plural(httpsHosts.size, 'mirror') }
      : { stored: false, detail: 'No mirror listed', count: 'Not stored' },
  };
  return NETWORKS.map(network => ({
    network, ...rows[network],
    live: network === liveNetwork,
    ...(network === liveNetwork && rows[network].stored ? { detail: 'Used for your browser download' } : {}),
  }));
}

function WhereItLives({ build }: { build: ManifestBuild }) {
  const rows = whereItLives(build);
  const stored = new Set(rows.filter(row => row.stored).map(row => row.network));
  const live = rows.find(row => row.live)?.network;
  return (
    <section className="t-panel md-where" aria-labelledby="where-h">
      <h3 id="where-h">Where it lives</h3>
      <p className="md-sub"><AvailStrip networks={stored} live={live} />Copies on {stored.size} of {NETWORKS.length} networks</p>
      <ul className="md-rows">
        {rows.map(row => (
          <li key={row.network}>
            <i className={`md-tile${row.stored ? (row.live ? ' live' : '') : ' off'}`} aria-hidden="true" />
            <span className="md-rows-txt">
              <span className="n">{NETWORK_LABELS[row.network]}</span>
              {row.network === 'arweave' && !row.stored ? <a href="#/storage">Add a permanent copy</a> : row.detail}
            </span>
            <span className="r">{row.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const RELATION_ROWS: Record<string, string> = {
  FINETUNE: 'Fine-tunes', QUANTIZED: 'Quantized', ADAPTER: 'Adapters', MERGE: 'Merges', BASE: 'Derived models',
};
const FROM: Record<string, string> = {
  FINETUNE: 'Fine-tuned from', QUANTIZED: 'Quantized from', ADAPTER: 'Adapter for', MERGE: 'Merged from',
};

function TreeLink({ entry }: { entry: RepoRef }) {
  return <a className="md-tree-link" href={modelHref(entry.slug)}><SlugName slug={entry.slug} /></a>;
}

function ModelTree({ ctx }: { ctx: ModelContext }) {
  const lineage = useLoad(hub => hub.lineage(ctx.repoId as Hex), [ctx.repoId]);
  const relation = relationOf(Number(ctx.row.repo.relation));
  if (lineage.status !== 'success') return null;
  const parent = lineage.data.ancestors[0];
  const derivatives = lineage.data.derivatives;
  if (!parent && derivatives.length === 0) return null;
  const groups = new Map<string, RepoRef[]>();
  for (const entry of derivatives) {
    const kind = relationOf(Number(entry.repo.relation));
    groups.set(kind, [...(groups.get(kind) ?? []), entry]);
  }
  return (
    <section className="t-panel md-tree" aria-labelledby="tree-h">
      <h3 id="tree-h">Model tree</h3>
      <ul className="md-rows">
        {parent && relation !== 'BASE' && (
          <li><span>{FROM[relation] ?? 'Derived from'}</span><span className="r"><TreeLink entry={parent} /></span></li>
        )}
        {Array.from(groups, ([kind, entries]) => (
          <li key={kind} className="md-tree-group">
            <span className="md-tree-head"><span>{RELATION_ROWS[kind] ?? 'Derived models'}</span><span className="r md-num">{entries.length}</span></span>
            <span className="md-tree-list">
              {entries.slice(0, 5).map(entry => <TreeLink key={entry.repoId} entry={entry} />)}
              {entries.length > 5 && <span className="md-muted">and {entries.length - 5} more</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="md-note">Recorded by each publisher. A model never endorses the ones made from it.</p>
    </section>
  );
}

/** Shown only when the reputation adapter holds signed results for this version. */
function Evaluations({ ctx }: { ctx: ModelContext }) {
  const state = useLoad(hub => hub.reputation(ctx.commit.commitHash as Hex), [ctx.commit.commitHash]);
  if (state.status !== 'success') return null;
  const attestations = state.data.groups.reduce((n, group) => n + group.attestations.length, 0);
  const benchmarks = state.data.groups.reduce((n, group) => n + group.benchmarks.length, 0);
  if (attestations + benchmarks === 0) return null;
  const href = formatRoute({ kind: 'model', repoId: ctx.repoId, slug: ctx.slug, tab: 'reputation', commit: ctx.routeCommit });
  return (
    <section className="t-panel" aria-labelledby="eval-h">
      <h3 id="eval-h">Evaluations</h3>
      <p className="md-sub">{plural(benchmarks, 'signed benchmark result')}, {plural(attestations, 'attestation')} for Version {ctx.version}.</p>
      <a href={href}>View signed records</a>
    </section>
  );
}

function ReadmeBar({ ctx }: { ctx: ModelContext }) {
  const content = ctx.content;
  const filesHref = formatRoute({ kind: 'model', repoId: ctx.repoId, slug: ctx.slug, tab: 'files', commit: ctx.routeCommit });
  const readme = content?.readme;
  return (
    <div className="md-readme-bar">
      <span className="md-mono">README.md</span>
      {readme?.status === 'verified' ? (
        <span className="md-ok"><Icon name="check" size={16} />Matches what the publisher signed</span>
      ) : readme?.status === 'unavailable' ? (
        <span className="md-warn"><Icon name="alert" size={16} />Couldn't be checked</span>
      ) : null}
      <span>Version {ctx.version}</span>
      <a href={filesHref} className="md-bar-end">View all files</a>
    </div>
  );
}

function Readme({ ctx }: { ctx: ModelContext }) {
  const [full, setFull] = useState(false);
  const content = ctx.content;
  if (!content) {
    return (
      <div className="t-notice t-notice--caution" role="status">
        <Icon name="alert" size={20} />
        <div><strong>The file list could not be checked just now.</strong> {ctx.contentError ? `${ctx.contentError}. ` : ''}Nothing is shown as verified until it can be. Try again in a moment.</div>
      </div>
    );
  }
  const { readme } = content;
  if (readme.status === 'absent') return <p className="md-muted md-empty-card">The publisher did not include a model card in this version.</p>;
  if (readme.status !== 'verified') {
    return (
      <div className="t-notice t-notice--caution" role="status">
        <Icon name="alert" size={20} />
        <div>The model card is listed but could not be fetched and checked. It is not shown unchecked.</div>
      </div>
    );
  }
  const text = readme.text;
  const long = text.length > 1500;
  return (
    <>
      <div className={full || !long ? undefined : 'md-clip'}>
        <Markdown className="c-prose md-readme" demoteHeadings>{stripFrontMatter(text)}</Markdown>
      </div>
      {!full && long && (
        <button className="t-btn t-btn--secondary md-wide md-more" type="button" onClick={() => setFull(true)}>Read the full model card</button>
      )}
      {hasFrontMatter(text) && (
        <p className="md-note md-fm">The card's metadata block is hidden. The fingerprint covers the whole file, metadata included.</p>
      )}
    </>
  );
}

export function ModelCardTab({ ctx, buildIndex, onBuild }: { ctx: ModelContext; buildIndex: number; onBuild: (i: number) => void }) {
  const build = ctx.content?.manifest.builds[buildIndex] ?? ctx.content?.manifest.builds[0];
  return (
    <div className="c-split md-split">
      <div className="c-main md-main">
        <ReadmeBar ctx={ctx} />
        <Readme ctx={ctx} />
      </div>
      <aside className="c-side md-side" aria-label="About this model">
        <GetIt ctx={ctx} buildIndex={buildIndex} onBuild={onBuild} />
        {build && <WhereItLives build={build} />}
        <ModelTree ctx={ctx} />
        <Evaluations ctx={ctx} />
      </aside>
    </div>
  );
}

