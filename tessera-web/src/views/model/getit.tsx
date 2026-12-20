/**
 * "Get it": the build picker, the checked browser download, the CLI line,
 * other ways to get the files and the proof of this version.
 */
import { useId, useState } from 'react';
import type { Commit, ContentSuccess } from '../../data';
import type { ManifestBuild } from '../../manifest';
import { settings } from '../../settings';
import { formatRoute } from '../../ui';
import { Command, Icon } from '../../components/kit';
import { magnetLinks } from '../../files';
import { buildHint, buildLabels, pullCommand } from '../../model/details';
import { formatBytes } from '../../model/present';
import { browserSources, type BrowserSource } from '../../download/sources';
import {
  sessionDownload, useDownloadState, type Download, type DownloadNotice, type PlannedFile,
} from '../../download/session';
import { browserTarget, canWriteFolders, folderTarget, pickFolder } from '../../download/targets';
import { Disclosure, EXPLORER, ProofRow, RegistryRecordRow } from './shared';
import type { ModelContext } from './context';

/** Above this the page suggests the CLI first (2 GB). */
export const LARGE_DOWNLOAD = 2_000_000_000;

const gateways = { ipfsGatewayUrl: settings.ipfsGatewayUrl, arweaveGatewayUrl: settings.arweaveGatewayUrl };

export function planFiles(build: ManifestBuild): PlannedFile[] {
  return build.shards.map(shard => ({
    path: shard.path, sizeBytes: shard.sizeBytes, sha256: shard.sha256, sources: browserSources(shard, gateways),
  }));
}

export function downloadKey(content: ContentSuccess, build: ManifestBuild): string {
  return `${content.identifier.id}#${build.id}`;
}

export function buildDownload(content: ContentSuccess, build: ManifestBuild): Download {
  return sessionDownload(downloadKey(content, build), () => planFiles(build));
}

/** "Filecoin storage providers over HTTPS", from the kinds of copies a browser can use. */
export function browserSourceWords(files: readonly { sources: readonly BrowserSource[] }[]): string | null {
  const kinds = new Set(files.flatMap(file => file.sources.map(source => source.kind)));
  const words: string[] = [];
  if (kinds.has('filecoin')) words.push('Filecoin storage providers');
  if (kinds.has('https')) words.push('HTTPS mirrors');
  if (kinds.has('ipfs')) words.push('an IPFS gateway');
  if (kinds.has('arweave')) words.push('Arweave');
  if (words.length === 0) return null;
  return words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

function base(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

export function noticeText(notice: DownloadNotice): string {
  switch (notice.kind) {
    case 'mismatch':
      return notice.used
        ? `${notice.bad} served a copy of ${base(notice.path)} that doesn't match. Tessera skipped it and used ${notice.used}.`
        : `${notice.bad} served a copy of ${base(notice.path)} that doesn't match. Tessera skipped it.`;
    case 'failed':
      return `No copy of ${base(notice.path)} could be fetched and checked. Nothing was kept for it.`;
    case 'unchecked':
      return `${base(notice.path)} is too big to check in this browser, so it was handed to your browser's downloads unchecked. Check your copy after it finishes.`;
  }
}

/** Progress, cancel, resume and the result of a checked download. */
export function DownloadStatus({ download, onStartOver }: { download: Download; onStartOver: () => void }) {
  const state = useDownloadState(download);
  if (state.phase === 'idle') return null;
  const percent = state.totalBytes > 0 ? Math.min(100, Math.floor((state.doneBytes / state.totalBytes) * 100)) : 0;
  const matched = state.files.filter(file => file.status === 'match').length;
  const failed = state.files.filter(file => file.status === 'failed').length;
  const unchecked = state.files.filter(file => file.status === 'unchecked').length;
  const mismatches = state.notices.filter(notice => notice.kind === 'mismatch');
  const amount = `${formatBytes(state.doneBytes)} of ${formatBytes(state.totalBytes)}`;
  return (
    <div className="md-dl" aria-live="polite">
      {mismatches.map((notice, i) => (
        <div key={i} className="t-notice t-notice--danger md-dl-notice" role="alert">
          <Icon name="xCircle" size={20} />
          <div>{noticeText(notice)} Your download is not affected.</div>
        </div>
      ))}
      {state.phase !== 'done' && (
        <>
          <div className="md-dl-line">
            <span>{state.phase === 'running' ? (state.current ? <>Checking <b>{base(state.current)}</b></> : 'Starting…') : 'Paused'}</span>
            <span className="md-num">{amount}</span>
          </div>
          <div className="md-bar" role="progressbar" aria-label="Download progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <i style={{ width: `${percent}%` }} />
          </div>
          <div className="md-dl-actions">
            {state.phase === 'running' ? (
              <button className="t-btn t-btn--secondary t-btn--sm" type="button" onClick={() => download.cancel()}>Cancel</button>
            ) : (
              <>
                <button className="t-btn t-btn--primary t-btn--sm" type="button" onClick={() => { void download.resume(); }}>Resume</button>
                <button className="t-btn t-btn--ghost t-btn--sm" type="button" onClick={onStartOver}>Start over</button>
              </>
            )}
          </div>
        </>
      )}
      {state.phase === 'done' && (
        <div className={`t-notice ${failed ? 't-notice--caution' : 't-notice--info'} md-dl-done`} role="status">
          <Icon name={failed ? 'alert' : 'check'} size={20} />
          <div>
            {matched > 0 && (
              <p><strong>{matched === state.files.length ? (matched === 1 ? 'The file matches' : `All ${matched} files match`) : `${matched} of ${state.files.length} files match`}</strong> the publisher's {matched === 1 ? 'fingerprint' : 'fingerprints'}.
                {' '}{state.target === 'folder' && state.folder ? <>Saved to <b>{state.folder}</b>.</> : 'Saved through your browser\'s downloads.'}</p>
            )}
            {unchecked > 0 && <p>{unchecked === 1 ? 'One file was' : `${unchecked} files were`} too big to check here. Check your copy after it finishes.</p>}
            {failed > 0 && <p>{failed === 1 ? 'One file' : `${failed} files`} could not be fetched and checked: {state.files.filter(f => f.status === 'failed').map(f => base(f.path)).join(', ')}. Try again, or use the CLI.</p>}
            {state.target === 'browser' && matched > 0 && <p className="md-muted">Each file was checked before it was handed over.{state.files.some(file => file.path.includes('/')) && <> Files in sub-folders are saved with <code className="md-inline">__</code> in their names.</>}</p>}
            <button className="t-btn t-btn--ghost t-btn--sm md-dl-again" type="button" onClick={onStartOver}>Download again</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Pick a target and start. Folder picker where the browser has one; browser downloads otherwise. */
export async function startDownload(download: Download): Promise<void> {
  if (canWriteFolders()) {
    try {
      const folder = await pickFolder();
      if (folder) {
        await download.start(folderTarget(folder));
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      // Permission refused or not allowed here: fall back to browser downloads.
    }
  }
  await download.start(browserTarget());
}

function BuildPicker({ builds, labels, selected, onSelect, manifest }: {
  builds: readonly ManifestBuild[];
  labels: string[];
  selected: number;
  onSelect: (index: number) => void;
  manifest: ContentSuccess['manifest'];
}) {
  const name = useId();
  return (
    <fieldset className="md-builds">
      <legend className="label">Build</legend>
      {builds.map((build, i) => (
        <label key={build.id} className={`md-opt${i === selected ? ' on' : ''}`}>
          <input type="radio" name={name} checked={i === selected} onChange={() => onSelect(i)} />
          <span className="md-opt-body">
            <span className="md-opt-head"><span>{labels[i]}</span><span className="md-opt-size">{formatBytes(build.sizeBytes)}</span></span>
            <span className="md-opt-hint">{buildHint(build, manifest)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function OtherWays({ ctx, build }: { ctx: ModelContext; build: ManifestBuild }) {
  const magnets = magnetLinks(build, ctx.name);
  const files = build.shards;
  const mirrorHosts = new Map<string, number>();
  const ipfs: string[] = [];
  const pieces: string[] = [];
  for (const shard of files) {
    for (const source of browserSources(shard, gateways)) {
      if (source.kind === 'filecoin' || source.kind === 'https') mirrorHosts.set(source.label, (mirrorHosts.get(source.label) ?? 0) + 1);
      if (source.kind === 'ipfs') ipfs.push(source.url);
    }
    for (const source of shard.sources) if (source.type === 'filecoin') pieces.push(source.ref);
  }
  const filesHref = formatRoute({ kind: 'model', repoId: ctx.repoId, slug: ctx.slug, tab: 'files', commit: ctx.routeCommit });
  const single = files.length === 1 ? files[0] : null;
  const singleSources = single ? browserSources(single, gateways) : [];
  return (
    <ul className="md-ways">
      <li>
        <span className="n">Torrent client</span>
        {magnets.length > 0 ? (
          <span className="md-ways-row">
            <a href={magnets[0].uri}>Open magnet link</a>
            <Command command={magnets[0].uri} label="magnet link" />
          </span>
        ) : <span className="md-muted">No torrent for this build.</span>}
      </li>
      <li>
        <span className="n">Filecoin and HTTPS mirrors</span>
        {mirrorHosts.size > 0 ? (
          <span className="md-muted">
            {Array.from(mirrorHosts, ([host, count]) => `${host} (${count} of ${files.length} files)`).join(', ')}.
            {' '}{pieces.length > 0 && `${pieces.length} Filecoin piece${pieces.length === 1 ? '' : 's'}. `}
            {single ? singleSources.filter(s => s.kind !== 'ipfs').map((s, i) => <a key={s.url} href={s.url} rel="noopener noreferrer">{i ? ' · ' : ''}{s.label}</a>) : <a href={filesHref}>Links for every file</a>}
          </span>
        ) : <span className="md-muted">Not stored.</span>}
      </li>
      <li>
        <span className="n">IPFS</span>
        {ipfs.length > 0
          ? <span className="md-muted">{ipfs.length} of {files.length} files. <a href={filesHref}>See the CIDs</a></span>
          : <span className="md-muted">Not stored.</span>}
      </li>
    </ul>
  );
}

export function ProofList({ commit, content }: { commit: Commit; content: ContentSuccess | null }) {
  return (
    <div className="md-proofs">
      <ProofRow label="Version id" value={commit.commitHash} />
      <ProofRow label="Manifest CID" value={commit.manifestCID} />
      <RegistryRecordRow commit={commit} />
      <ProofRow label="Signed by" value={commit.author} href={`${EXPLORER}/address/${commit.author}`} />
      <p className="md-note">
        {content
          ? 'These are what Tessera checks your download against. The file list above matched the manifest CID when this page loaded.'
          : 'The manifest could not be checked just now, so nothing on this page is marked verified.'}
        {' '}Names are first come, first served: the signer's address is what identifies the publisher.
      </p>
    </div>
  );
}

export function GetIt({ ctx, buildIndex, onBuild }: { ctx: ModelContext; buildIndex: number; onBuild: (i: number) => void }) {
  const [showCli, setShowCli] = useState(false);
  const [confirmLarge, setConfirmLarge] = useState(false);
  const [, rerender] = useState(0);
  const content = ctx.content;
  const builds = content?.manifest.builds ?? [];
  const build = builds[buildIndex] ?? builds[0];
  const proofId = useId();
  const waysId = useId();

  if (!content || !build) {
    return (
      <section className="t-panel md-get" aria-labelledby="get-h">
        <h3 id="get-h">Get it</h3>
        <p className="md-muted">{content ? 'This version lists no files.' : 'The file list could not be checked, so there is nothing to download yet.'}</p>
        <Disclosure label="Show proof" id={proofId} className="md-proof-wrap"><ProofList commit={ctx.commit} content={content} /></Disclosure>
      </section>
    );
  }

  const labels = buildLabels(builds);
  const download = buildDownload(content, build);
  const files = planFiles(build);
  const words = browserSourceWords(files);
  const fetchable = files.every(file => file.sources.length > 0);
  const large = build.sizeBytes > LARGE_DOWNLOAD;
  const command = pullCommand(ctx.slug, content.manifest, build.id, ctx.isLatest ? undefined : ctx.version);

  function onDownload() {
    if (large && !confirmLarge) {
      setConfirmLarge(true);
      setShowCli(true);
      return;
    }
    void startDownload(download);
  }

  function startOver() {
    download.cancel();
    void startDownload(download).then(() => rerender(n => n + 1));
  }

  return (
    <section className="t-panel md-get" aria-labelledby="get-h">
      <h3 id="get-h">Get it</h3>
      {builds.length > 1 && <BuildPicker builds={builds} labels={labels} selected={buildIndex} onSelect={onBuild} manifest={content.manifest} />}
      {builds.length === 1 && (
        <p className="md-one-build"><b>{labels[0]}</b> · {formatBytes(build.sizeBytes)}<span className="md-opt-hint">{buildHint(build, content.manifest)}</span></p>
      )}
      <button className="t-btn t-btn--primary t-btn--lg md-wide" type="button" onClick={onDownload} disabled={!fetchable}
        aria-describedby={`${waysId}-note`}>
        <Icon name="download" size={18} />Download model · {formatBytes(build.sizeBytes)}
      </button>
      <p className="md-note" id={`${waysId}-note`}>
        {!fetchable
          ? 'Some files have no copy a browser can fetch. Use the CLI or a torrent client.'
          : large && confirmLarge
            ? 'Large download. The CLI is faster, resumes after a restart and also uses BitTorrent.'
            : `Downloads from ${words} and checks every file in your browser against the publisher's fingerprint.`}
      </p>
      {large && confirmLarge && (
        <button className="t-btn t-btn--ghost t-btn--sm" type="button" onClick={() => { void startDownload(download); }}>Download in the browser anyway</button>
      )}
      <DownloadStatus download={download} onStartOver={startOver} />
      <button className="t-btn t-btn--secondary md-wide md-cli-btn" type="button" aria-expanded={showCli} onClick={() => setShowCli(value => !value)}>
        <Icon name="terminal" size={18} />Use with CLI
      </button>
      {showCli && (
        <div className="md-cli">
          <Command command={command} label="pull command" />
          <p className="md-note">Picks the healthiest copy, resumes, uses BitTorrent and checks every file against the publisher's fingerprint. <a href="#/docs?section=install">Install the CLI</a></p>
        </div>
      )}
      <div className="md-sep">
        <Disclosure label="Other ways to get it" id={waysId} className="md-ways-wrap"><OtherWays ctx={ctx} build={build} /></Disclosure>
        <p className="md-note md-ways-sub">Magnet link, Filecoin, IPFS, HTTPS mirror</p>
      </div>
      <Disclosure label="Show proof" id={proofId} className="md-proof-wrap"><ProofList commit={ctx.commit} content={content} /></Disclosure>
    </section>
  );
}
