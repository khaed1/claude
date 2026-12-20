/**
 * Files tab (ModelFiles.dc.html): version picker, format filter, the file
 * table and, for a chosen file, where it lives, "Check your copy" and proof.
 */
import { useEffect, useId, useRef, useState } from 'react';
import type { Bytes32 } from '../../ui';
import { formatRoute, navigate } from '../../ui';
import type { ManifestBuild, ManifestShard } from '../../manifest';
import { settings } from '../../settings';
import { Icon, TileAvatar } from '../../components/kit';
import { canHashInBrowser, hashFile, type HashFileResult } from '../../files';
import { buildLabels, fileRows, shortHex, type FileRow } from '../../model/details';
import { formatBytes, formatLabel, NETWORK_LABELS, timeAgo } from '../../model/present';
import { changeTitle, diffManifests, lastChanges } from '../../model/diff';
import { browserSources, type BrowserSource } from '../../download/sources';
import { useCheck, recordSource, type FileCheck } from '../../download/checks';
import { fetchFile } from '../../download/fetchFile';
import { sessionDownload, useDownloadState, type Download } from '../../download/session';
import { browserTarget, fileTarget, pickFile, downloadName } from '../../download/targets';
import { DownloadStatus } from './getit';
import { Disclosure, fileNetworks, MiniStrip, ProofRow } from './shared';
import { useVersionManifests, versionList } from './versions-data';
import type { ModelContext } from './context';

const gateways = { ipfsGatewayUrl: settings.ipfsGatewayUrl, arweaveGatewayUrl: settings.arweaveGatewayUrl };
/** Largest file "Check every copy" fetches from each source (64 MB). */
export const SOURCE_CHECK_LIMIT = 64_000_000;
const WEIGHTS = /\.(safetensors|gguf|bin|pt|pth|onnx|ckpt|h5|msgpack|tflite|mlmodel)$/i;

function base(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

function CheckCell({ sha256 }: { sha256: string }) {
  const check = useCheck(sha256);
  if (check.result === 'match') return <span className="md-ok"><Icon name="check" size={14} />Matches</span>;
  if (check.result === 'mismatch') return <span className="md-bad"><Icon name="xCircle" size={14} />No good copy</span>;
  return <span className="md-muted" title="The publisher signed this file's fingerprint. Download it or check your copy to compare.">Fingerprint signed</span>;
}

/** Download one file with the same checks. Chrome and Edge ask where to save it. */
function fileDownload(ctx: ModelContext, row: FileRow): Download {
  const key = `${ctx.content?.identifier.id ?? ctx.commit.manifestCID}#file#${row.key}`;
  return sessionDownload(key, () => [{
    path: row.shard.path, sizeBytes: row.shard.sizeBytes, sha256: row.shard.sha256, sources: browserSources(row.shard, gateways),
  }]);
}

async function startFileDownload(download: Download, path: string) {
  try {
    const handle = await pickFile(downloadName(path));
    if (handle) {
      await download.start(fileTarget(handle));
      return;
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return;
  }
  await download.start(browserTarget());
}

/** The row's per-network status for one file, from this session's checks. */
export interface CopyRow {
  readonly network: keyof typeof NETWORK_LABELS;
  readonly stored: boolean;
  readonly detail: string;
  readonly status: 'match' | 'mismatch' | 'unchecked' | 'absent' | 'client';
}

export function copyRows(build: ManifestBuild, shard: ManifestShard, check: FileCheck): CopyRow[] {
  const sources = browserSources(shard, gateways);
  const result = (list: BrowserSource[]) => {
    const values = list.map(source => check.sources.get(source.url));
    if (values.includes('match')) return values.includes('mismatch') ? 'mismatch' as const : 'match' as const;
    if (values.includes('mismatch')) return 'mismatch' as const;
    return 'unchecked' as const;
  };
  const describe = (list: BrowserSource[]) => list.map(source => {
    const value = check.sources.get(source.url);
    return value === 'match' ? `${source.label} matches` : value === 'mismatch' ? `${source.label} skipped` : value === 'unreachable' ? `${source.label} unreachable` : source.label;
  }).join(' · ');
  const torrent = Boolean(build.bittorrent?.infoHash || build.bittorrent?.infoHashV2) || shard.sources.some(s => s.type.startsWith('bittorrent'));
  const pieces = shard.sources.filter(s => s.type === 'filecoin');
  const providers = sources.filter(s => s.kind === 'filecoin');
  const mirrors = sources.filter(s => s.kind === 'filecoin' || s.kind === 'https');
  const ipfs = sources.filter(s => s.kind === 'ipfs');
  const arweave = sources.filter(s => s.kind === 'arweave');
  return [
    { network: 'bittorrent', stored: torrent, detail: torrent ? 'Part of the build\'s torrent · use a torrent client' : '', status: torrent ? 'client' : 'absent' },
    { network: 'filecoin', stored: pieces.length > 0, detail: pieces.length ? (providers.length ? `Retrieved from ${providers.map(p => p.label).join(', ')}` : 'Piece kept by a storage provider') : '', status: pieces.length ? (providers.length ? result(providers) : 'client') : 'absent' },
    { network: 'arweave', stored: shard.sources.some(s => s.type === 'arweave'), detail: describe(arweave), status: arweave.length ? result(arweave) : shard.sources.some(s => s.type === 'arweave') ? 'client' : 'absent' },
    { network: 'ipfs', stored: shard.sources.some(s => s.type === 'ipfs'), detail: describe(ipfs), status: ipfs.length ? result(ipfs) : shard.sources.some(s => s.type === 'ipfs') ? 'client' : 'absent' },
    { network: 'https', stored: mirrors.length > 0, detail: describe(mirrors), status: mirrors.length ? result(mirrors) : 'absent' },
  ];
}

function StatusText({ row, check }: { row: CopyRow; check: FileCheck }) {
  switch (row.status) {
    case 'match': return <span className="md-ok"><Icon name="check" size={14} />Matches</span>;
    case 'mismatch': {
      const bad = [...check.sources.values()].filter(value => value === 'mismatch').length;
      return <span className="md-bad"><Icon name="xCircle" size={14} />{bad} mismatch</span>;
    }
    case 'unchecked': return <span className="md-muted">Not checked yet</span>;
    case 'client': return <span className="md-muted">Outside the browser</span>;
    case 'absent': return <span className="md-muted">Not stored</span>;
  }
}

function useSourceCheck(shard: ManifestShard) {
  const [state, setState] = useState<'idle' | 'running' | 'done'>('idle');
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function run() {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setState('running');
    for (const source of browserSources(shard, gateways)) {
      const nothing = async () => ({ write() {}, finish() {}, discard() {}, suspend() {} });
      try {
        const result = await fetchFile({ file: shard, sources: [source], open: nothing, signal: abort.signal });
        if (result.ok) recordSource(shard.sha256, source.url, 'match');
        else for (const skip of result.skips) recordSource(shard.sha256, skip.source.url, skip.reason);
      } catch {
        if (abort.signal.aborted) { setState('idle'); return; }
      }
    }
    setState('done');
  }
  return { state, run };
}

function CheckYourCopy({ shard }: { shard: ManifestShard }) {
  const inputId = useId();
  const [state, setState] = useState<
    | { phase: 'idle' }
    | { phase: 'running'; done: number; total: number; name: string }
    | { phase: 'done'; result: HashFileResult; name: string }
    | { phase: 'error'; message: string }
  >({ phase: 'idle' });
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { controller.current?.abort(); setState({ phase: 'idle' }); }, [shard.sha256]);

  async function check(file: File) {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setState({ phase: 'running', done: 0, total: file.size, name: file.name });
    const started = Date.now();
    try {
      const result = await hashFile(file, {
        expectedSha256: shard.sha256, expectedSize: shard.sizeBytes, signal: abort.signal,
        onProgress: (done, total) => setState({ phase: 'running', done, total, name: file.name }),
      });
      void started;
      setState({ phase: 'done', result, name: file.name });
    } catch (error) {
      if (abort.signal.aborted) setState({ phase: 'idle' });
      else setState({ phase: 'error', message: error instanceof Error ? error.message : 'The file could not be read.' });
    }
  }

  if (!canHashInBrowser(shard.sizeBytes)) {
    return (
      <div className="md-check">
        <h3>Check your copy</h3>
        <p className="md-sub">This file is 2 GB or more, which is too big to check in a browser tab. Check it with the CLI:</p>
        <code className="md-inline">tessera verify &lt;folder&gt;</code>
      </div>
    );
  }
  const percent = state.phase === 'running' && state.total ? Math.floor((state.done / state.total) * 100) : 0;
  return (
    <div className="md-check">
      <h3>Check your copy</h3>
      <p className="md-sub">Your file is read on your machine and never uploaded.</p>
      {state.phase !== 'running' && (
        <label className="t-btn t-btn--secondary t-btn--sm md-file-btn" htmlFor={inputId}>
          <Icon name="shield" size={16} />{state.phase === 'done' ? 'Check another file' : `Choose ${base(shard.path)}`}
          <input id={inputId} type="file" className="c-sr" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void check(file);
          }} />
        </label>
      )}
      {state.phase === 'running' && (
        <div className="md-check-run" aria-live="polite">
          <p>Checking on your machine: {formatBytes(state.done)} of {formatBytes(state.total)}, {percent}%</p>
          <div className="md-bar" role="progressbar" aria-label="Checking your copy" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{ width: `${percent}%` }} /></div>
          <button className="t-btn t-btn--secondary t-btn--sm" type="button" onClick={() => controller.current?.abort()}>Stop checking</button>
        </div>
      )}
      {state.phase === 'done' && (
        state.result.hashMatches && state.result.sizeMatches ? (
          <div className="t-notice t-notice--info" role="status"><Icon name="check" size={20} /><div><strong>Your copy matches.</strong> {state.name} has exactly the bytes the publisher signed.</div></div>
        ) : (
          <div className="t-notice t-notice--danger" role="alert"><Icon name="xCircle" size={20} /><div><strong>Your copy is different.</strong> {state.name} {state.result.sizeMatches ? 'has the right size but different bytes' : 'has a different size'}. Download it again from Tessera.</div></div>
        )
      )}
      {state.phase === 'error' && <p className="md-bad" role="alert">{state.message}</p>}
    </div>
  );
}

function FileDetail({ ctx, row, onClose, labels }: { ctx: ModelContext; row: FileRow; onClose: () => void; labels: Map<string, string> }) {
  const { build, shard } = row;
  const check = useCheck(shard.sha256);
  const rows = copyRows(build, shard, check);
  const stored = rows.filter(r => r.stored).length;
  const sourceCheck = useSourceCheck(shard);
  const download = fileDownload(ctx, row);
  const dl = useDownloadState(download);
  const proofId = useId();
  const pieces = shard.sources.filter(s => s.type === 'filecoin').map(s => s.ref);
  const ipfs = shard.sources.filter(s => s.type === 'ipfs').map(s => s.ref);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [row.key]);
  const fetchable = browserSources(shard, gateways).length > 0;
  return (
    <section className="md-detail" aria-labelledby="file-detail-h">
      <header className="md-detail-head">
        <Icon name={WEIGHTS.test(shard.path) ? 'cube' : 'file'} size={20} />
        <div className="md-detail-title">
          <h2 id="file-detail-h" ref={heading} tabIndex={-1}>{shard.path}</h2>
          <p>{formatBytes(shard.sizeBytes)} · {labels.get(build.id)} build</p>
        </div>
        {check.result === 'match' && <span className="t-badge t-badge--verified"><Icon name="check" size={14} />Matches</span>}
        <button className="t-btn t-btn--primary t-btn--sm" type="button" disabled={!fetchable || dl.phase === 'running'}
          onClick={() => { void startFileDownload(download, shard.path); }}>
          <Icon name="download" size={16} />Download file
        </button>
        <button className="md-icon-btn" type="button" aria-label="Close file details" onClick={onClose}><Icon name="close" size={18} /></button>
      </header>
      <DownloadStatus download={download} onStartOver={() => { void startFileDownload(download, shard.path); }} />
      <div className="md-detail-body">
        <div>
          <h3>Where this file lives</h3>
          <p className="md-sub">Copies on {stored} of 5 networks. Every copy is checked against the same fingerprint.</p>
          <ul className="md-rows">
            {rows.map(r => (
              <li key={r.network}>
                <i className={`md-tile${r.stored ? '' : ' off'}`} aria-hidden="true" />
                <span className="md-rows-txt"><span className="n">{NETWORK_LABELS[r.network]}</span>{r.network === 'arweave' && !r.stored ? <a href="#/storage">Add a permanent copy</a> : r.detail}</span>
                <span className="r"><StatusText row={r} check={check} /></span>
              </li>
            ))}
          </ul>
          {fetchable && shard.sizeBytes <= SOURCE_CHECK_LIMIT && (
            <button className="t-btn t-btn--secondary t-btn--sm md-src-check" type="button" disabled={sourceCheck.state === 'running'} onClick={() => { void sourceCheck.run(); }}>
              {sourceCheck.state === 'running' ? 'Checking every copy…' : 'Check every copy now'}
            </button>
          )}
        </div>
        <div>
          <CheckYourCopy shard={shard} />
          <Disclosure label="Show proof" id={proofId} className="md-proof-wrap">
            <div className="md-proofs">
              <ProofRow label="Fingerprint" value={shard.sha256} />
              {build.bittorrent?.infoHash && <ProofRow label="BitTorrent info hash" value={build.bittorrent.infoHash} />}
              {build.bittorrent?.infoHashV2 && <ProofRow label="BitTorrent v2 info hash" value={build.bittorrent.infoHashV2} />}
              {ipfs.map(cid => <ProofRow key={cid} label="IPFS CID" value={cid} />)}
              {pieces.map(cid => <ProofRow key={cid} label="Filecoin piece CID" value={cid} />)}
              <p className="md-note">The fingerprint is the file's SHA-256, as signed in Version {ctx.version}.</p>
            </div>
          </Disclosure>
        </div>
      </div>
    </section>
  );
}

function MismatchNotices({ rows }: { rows: FileRow[] }) {
  // Re-render on checks; show one line per file where a source served wrong bytes.
  return <>{rows.map(row => <MismatchNotice key={row.key} row={row} />)}</>;
}

function MismatchNotice({ row }: { row: FileRow }) {
  const check = useCheck(row.shard.sha256);
  const sources = browserSources(row.shard, gateways);
  const bad = sources.filter(source => check.sources.get(source.url) === 'mismatch');
  if (bad.length === 0) return null;
  const good = sources.find(source => check.sources.get(source.url) === 'match');
  return (
    <div className="t-notice t-notice--danger md-mismatch" role="alert">
      <Icon name="xCircle" size={20} />
      <div><strong>{bad.map(source => source.label).join(', ')} served a copy of {base(row.shard.path)} that doesn't match.</strong>{' '}
        {good ? `Tessera skipped it and used ${good.label}. Your download is not affected.` : 'Tessera skipped it.'}</div>
    </div>
  );
}

export function FilesTab({ ctx }: { ctx: ModelContext }) {
  const [format, setFormat] = useState<string>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const history = ctx.history.status === 'success' ? ctx.history.data : null;
  const slots = useVersionManifests(history);
  const versionsOld = history ? versionList(history, slots, ctx.version) : null;
  const lastChange = versionsOld ? lastChanges(versionsOld) : null;
  const selectId = useId();
  const content = ctx.content;

  if (!content) {
    return (
      <div className="t-notice t-notice--caution md-tab-notice" role="status">
        <Icon name="alert" size={20} />
        <div><strong>The file list could not be checked just now.</strong> Files are shown only after the list matches the registry record. Try again in a moment.</div>
      </div>
    );
  }
  const manifest = content.manifest;
  const builds = manifest.builds;
  const labels = new Map(builds.map((build, i) => [build.id, buildLabels(builds)[i]]));
  const formats = Array.from(new Set(builds.map(build => build.format.toLowerCase())));
  const all = fileRows(manifest);
  const rows = format === 'all' ? all : all.filter(row => row.build.format.toLowerCase() === format);
  const total = rows.reduce((sum, row) => sum + row.shard.sizeBytes, 0);
  const shownBuilds = new Set(rows.map(row => row.build.id)).size;
  const open = rows.find(row => row.key === selected) ?? null;
  const thisDiff = versionsOld && versionsOld.length > 0
    ? (() => {
      const current = versionsOld[versionsOld.length - 1];
      const previous = versionsOld.length > 1 ? versionsOld[versionsOld.length - 2] : null;
      if (!current.manifest || (previous && !previous.manifest)) return null;
      return changeTitle(diffManifests(previous?.manifest ?? null, current.manifest), !previous);
    })()
    : null;
  const versionsHref = formatRoute({ kind: 'model', repoId: ctx.repoId, slug: ctx.slug, tab: 'versions' });

  function pickVersion(hash: string) {
    const commit = history?.find(entry => entry.commitHash === hash);
    if (!commit) return;
    const head = commit.commitHash === ctx.row.head?.commitHash;
    navigate({ kind: 'model', repoId: ctx.repoId, slug: ctx.slug, tab: 'files', ...(head ? {} : { commit: commit.commitHash as Bytes32 }) });
  }

  return (
    <div className="md-files">
      <div className="md-fbar">
        <label className="md-sel" htmlFor={selectId}>
          <span className="c-sr">Version</span>
          <Icon name="branch" size={16} />
          <select id={selectId} value={ctx.commit.commitHash} onChange={event => pickVersion(event.currentTarget.value)} disabled={!history}>
            {(history ?? [ctx.commit]).map(commit => (
              <option key={commit.commitHash} value={commit.commitHash}>
                Version {Number(commit.index) + 1}{Number(commit.index) + 1 === ctx.latest ? ' · latest' : ''}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={16} />
        </label>
        {formats.length > 1 && (
          <div className="md-seg" role="group" aria-label="Show files of">
            <button type="button" aria-pressed={format === 'all'} onClick={() => setFormat('all')}>All</button>
            {formats.map(f => <button key={f} type="button" aria-pressed={format === f} onClick={() => setFormat(f)}>{formatLabel(f)}</button>)}
          </div>
        )}
        <span className="md-fcount">{rows.length} file{rows.length === 1 ? '' : 's'} · {formatBytes(total)} in {shownBuilds} build{shownBuilds === 1 ? '' : 's'}</span>
        <a className="md-fhist" href={versionsHref}><Icon name="history" size={16} />History: {ctx.latest} version{ctx.latest === 1 ? '' : 's'}</a>
      </div>

      <div className="md-box">
        <div className="md-box-head">
          <TileAvatar owner={ctx.commit.author} small />
          <span className="md-mono" title={ctx.commit.author}>{shortHex(ctx.commit.author)}</span>
          <span className="md-box-title">{thisDiff ?? <span className="t-skel md-skel" aria-hidden="true" />}</span>
          <span className="md-box-end">Version {ctx.version} · {timeAgo(ctx.commit.timestamp)}</span>
        </div>
        <div className="c-scroll">
          <table className="c-table md-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col" className="c-num">Size</th>
                <th scope="col">Copies</th>
                <th scope="col">Check</th>
                <th scope="col">Last change</th>
                <th scope="col"><span className="c-sr">Download</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => {
                const change = lastChange?.get(row.key);
                return (
                  <tr key={row.key} className={row.key === selected ? 'md-sel-row' : undefined}>
                    <td>
                      <span className="md-fname">
                        <Icon name={WEIGHTS.test(row.shard.path) ? 'cube' : 'file'} size={16} />
                        <button type="button" className="md-link" aria-expanded={row.key === selected}
                          onClick={() => setSelected(current => (current === row.key ? null : row.key))}>
                          {row.shard.path}
                        </button>
                        {builds.length > 1 && <span className="md-build-tag">{labels.get(row.build.id)}</span>}
                      </span>
                    </td>
                    <td className="c-num md-num">{formatBytes(row.shard.sizeBytes)}</td>
                    <td><MiniStrip networks={fileNetworks(row.build, row.shard)} /></td>
                    <td><CheckCell sha256={row.shard.sha256} /></td>
                    <td className="md-change">{change ? `${change.title} · Version ${change.version}` : lastChange ? '' : <span className="t-skel md-skel" aria-hidden="true" />}</td>
                    <td className="md-dl-cell">
                      <button className="md-icon-btn" type="button" aria-label={`Download ${row.shard.path}`}
                        disabled={browserSources(row.shard, gateways).length === 0}
                        onClick={() => { setSelected(row.key); void startFileDownload(fileDownload(ctx, row), row.shard.path); }}>
                        <Icon name="download" size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="md-note md-legend">Copies show which networks hold each file: BitTorrent, Filecoin, Arweave, IPFS, HTTPS mirror. "Matches" appears once this browser has fetched the file and its bytes equal the fingerprint the publisher signed for Version {ctx.version}.</p>
      <MismatchNotices rows={rows} />
      {open && <FileDetail ctx={ctx} row={open} labels={labels} onClose={() => setSelected(null)} />}
    </div>
  );
}
