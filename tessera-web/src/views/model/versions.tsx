/**
 * Versions tab (ModelVersions.dc.html): every registry commit newest first,
 * what changed (computed from the verified manifests), proof per version, and
 * how to pin one with the CLI.
 */
import { useId } from 'react';
import type { Commit } from '../../data';
import { formatRoute, type Bytes32 } from '../../ui';
import { Command, Icon, TileAvatar } from '../../components/kit';
import { describeSource } from '../../files';
import { settings } from '../../settings';
import { changeSummary, changeTitle, diffManifests } from '../../model/diff';
import { shortHex } from '../../model/details';
import { timeAgo } from '../../model/present';
import { Disclosure } from './shared';
import { ProofList } from './getit';
import { useVersionManifests, type ManifestSlot } from './versions-data';
import type { ModelContext } from './context';

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatDate(seconds: bigint | number): string {
  return DATE.format(new Date(Number(seconds) * 1000));
}

/** A safe link for a commit's change-notes URI (ipfs://, ar:// or https://), or null. */
export function changelogHref(uri: string): string | null {
  const value = uri.trim();
  if (!value) return null;
  const gateways = { ipfsGatewayUrl: settings.ipfsGatewayUrl, arweaveGatewayUrl: settings.arweaveGatewayUrl };
  if (value.startsWith('ipfs://')) return describeSource({ type: 'ipfs', ref: value }, gateways).href;
  if (value.startsWith('ar://')) return describeSource({ type: 'arweave', ref: value }, gateways).href;
  if (value.startsWith('https://')) return describeSource({ type: 'https', ref: value }, gateways).href;
  return null;
}

/** What changed in `commit` against the version before it, once both manifests are read. */
export function versionChange(commit: Commit, previous: Commit | null, slots: ReadonlyMap<string, ManifestSlot>) {
  const slot = slots.get(commit.manifestCID);
  const before = previous ? slots.get(previous.manifestCID) : null;
  if (!slot || slot.status === 'loading' || (before && before.status === 'loading')) return { status: 'loading' as const };
  if (slot.status === 'failed' || (before && before.status === 'failed')) return { status: 'failed' as const };
  const diff = diffManifests(before && before.status === 'ready' ? before.manifest : null, slot.manifest);
  return { status: 'ready' as const, title: changeTitle(diff, !previous), summary: changeSummary(diff, !previous), diff };
}

function VersionRow({ ctx, commit, previous, slots }: { ctx: ModelContext; commit: Commit; previous: Commit | null; slots: ReadonlyMap<string, ManifestSlot> }) {
  const number = Number(commit.index) + 1;
  const latest = number === ctx.latest;
  const shown = commit.commitHash === ctx.commit.commitHash;
  const change = versionChange(commit, previous, slots);
  const pin = latest ? undefined : commit.commitHash as Bytes32;
  const filesHref = formatRoute({ kind: 'model', repoId: ctx.repoId, slug: ctx.slug, tab: 'files', ...(pin ? { commit: pin } : {}) });
  const cardHref = formatRoute({ kind: 'model', repoId: ctx.repoId, slug: ctx.slug, tab: 'card', ...(pin ? { commit: pin } : {}) });
  const notes = changelogHref(commit.changelogURI);
  const proofId = useId();
  return (
    <li className="md-vrow" aria-current={shown ? 'true' : undefined}>
      <span className={`md-vmark${shown ? ' on' : ''}`} aria-hidden="true" />
      <div className="md-vbody">
        <div className="md-vhead">
          <h3>Version {number}</h3>
          {latest && <span className="t-badge t-badge--info">Latest</span>}
          {shown && !latest && <span className="t-badge t-badge--caution">Shown</span>}
          <span className="md-vtime" title={`${formatDate(commit.timestamp)} (UTC)`}>{timeAgo(commit.timestamp)}</span>
        </div>
        <p className="md-vtitle">
          {change.status === 'ready' ? change.title : change.status === 'failed' ? 'Changes could not be read' : <span className="t-skel md-skel" aria-hidden="true" />}
        </p>
        {notes && <p className="md-vnote"><a href={notes} target="_blank" rel="noopener noreferrer">Publisher's change notes<Icon name="external" size={14} /></a></p>}
        <p className="md-vmeta">
          <TileAvatar owner={commit.author} small />
          <span>Published by <span className="md-mono" title={commit.author}>{shortHex(commit.author)}</span></span>
          {change.status === 'ready' && <span className="md-muted">{change.summary}</span>}
        </p>
        <div className="md-vlinks">
          <a href={filesHref}><Icon name="folder" size={16} />Browse files</a>
          {!shown && <a href={cardHref}><Icon name="file" size={16} />Open this version</a>}
        </div>
        <Disclosure label="Show proof" id={proofId} className="md-proof-wrap md-vproof">
          <ProofList commit={commit} content={null} />
        </Disclosure>
      </div>
    </li>
  );
}

export function VersionsTab({ ctx }: { ctx: ModelContext }) {
  const history = ctx.history.status === 'success' ? ctx.history.data : null;
  const slots = useVersionManifests(history);
  const ordered = history ? [...history].sort((a, b) => Number(b.index) - Number(a.index)) : [];
  const first = ordered[ordered.length - 1];
  const head = ordered[0];
  return (
    <div className="c-split md-split">
      <div className="c-main">
        <div className="md-vtop">
          <div>
            <h2 className="h2">Version history</h2>
            <p className="md-lede">Every version is recorded in a public registry and can't be changed or removed. Older versions stay downloadable.</p>
          </div>
          {history && <span className="md-muted">{history.length} version{history.length === 1 ? '' : 's'} · newest first</span>}
        </div>
        {ctx.history.status === 'loading' && <div className="md-box md-vlist-wait" aria-busy="true" aria-label="Loading versions"><span className="t-skel md-skel" /><span className="t-skel md-skel" /></div>}
        {ctx.history.status === 'error' && (
          <div className="t-notice t-notice--danger" role="alert"><Icon name="offline" size={20} /><div>The version history could not be read. <button className="t-btn t-btn--ghost t-btn--sm" type="button" onClick={ctx.history.reload}>Try again</button></div></div>
        )}
        {history && (
          <ol className="md-box md-vlist">
            {ordered.map((commit, i) => <VersionRow key={commit.commitHash} ctx={ctx} commit={commit} previous={ordered[i + 1] ?? null} slots={slots} />)}
          </ol>
        )}
      </div>
      <aside className="c-side md-side" aria-label="About versions">
        <section className="t-panel" aria-labelledby="pin-h">
          <h3 id="pin-h">Pin a version</h3>
          <p className="md-sub">Ask for a version by number and you get the same files every time, even after the publisher adds new ones.</p>
          <Command command={`tessera pull ${ctx.slug}@v${ctx.version}`} label="pinned pull command" />
          <p className="md-note">Leave out <code className="md-inline">@v{ctx.version}</code> to always get the latest version. <a href="#/docs?section=download">CLI quickstart</a></p>
        </section>
        <section className="t-panel" aria-labelledby="about-h">
          <h3 id="about-h">About this history</h3>
          <dl className="md-kv">
            <div><dt>Versions</dt><dd>{ctx.latest}</dd></div>
            {first && <div><dt>First release</dt><dd>{formatDate(first.timestamp)}</dd></div>}
            {head && <div><dt>Latest</dt><dd>Version {Number(head.index) + 1} · {formatDate(head.timestamp)}</dd></div>}
            <div><dt>Publisher</dt><dd className="md-mono" title={ctx.row.repo.owner}>{shortHex(ctx.row.repo.owner)}</dd></div>
            {hasAddress(ctx.row.repo.maintainer) && <div><dt>Maintainer</dt><dd className="md-mono" title={ctx.row.repo.maintainer}>{shortHex(ctx.row.repo.maintainer)}</dd></div>}
            {hasAddress(ctx.row.repo.pendingOwner) && <div><dt>Handing over to</dt><dd className="md-mono" title={ctx.row.repo.pendingOwner}>{shortHex(ctx.row.repo.pendingOwner)}</dd></div>}
            <div><dt>Registry</dt><dd>Sepolia testnet</dd></div>
          </dl>
          <p className="md-note md-kv-note">Only the publisher, or a maintainer they name, can add a version. Nobody can edit or delete one.</p>
          <p className="md-note md-kv-note">{hasAddress(ctx.row.repo.pendingOwner)
            ? 'When the new owner accepts, the current maintainer loses access. The new owner names a maintainer again if they want one.'
            : 'Handing the repository to a new owner removes its maintainer once they accept.'}</p>
        </section>
      </aside>
    </div>
  );
}

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

function hasAddress(value: string | undefined): value is string {
  return typeof value === 'string' && value.toLowerCase() !== ZERO_ADDRESS;
}
