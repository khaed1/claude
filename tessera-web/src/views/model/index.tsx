/**
 * The model page (Model, ModelFiles, ModelVersions, MobileModel artboards):
 * header with the publisher's tiles, name, verified badge, purpose and fact
 * chips; tabs for the model card, files and versions; a sticky download bar
 * on phones. Data: the registry record, its history and the verified
 * manifest of the version shown (head, or `?commit=`).
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import type { Hex } from 'viem';
import { useHub, useLoad, type CommitRow, type ContentResult } from '../../data';
import { formatRoute, navigate, type Bytes32, type ModelTab } from '../../ui';
import { Command, Icon, TileAvatar } from '../../components/kit';
import { RegistryError } from '../../components/states';
import { factChips, fileRows, purposeOf, pullCommand, shortHex } from '../../model/details';
import { formatBytes, relationText, splitSlug, timeAgo } from '../../model/present';
import { ModelCardTab } from './card';
import { FilesTab } from './files';
import { VersionsTab } from './versions';
import { buildDownload, startDownload } from './getit';
import type { ModelContext } from './context';
import './model.css';

const ReputationView = lazy(() => import('../reputation'));

export interface ModelPageProps {
  readonly repoId: Bytes32;
  readonly slug?: string;
  readonly tab: ModelTab;
  readonly commit?: Bytes32;
}

function Header({ ctx, tab }: { ctx: ModelContext; tab: ModelTab }) {
  const { namespace, name } = splitSlug(ctx.slug);
  const content = ctx.content;
  const readme = content?.readme.status === 'verified' ? content.readme.text : null;
  const verified = content !== null && content.readme.status !== 'unavailable';
  const purpose = purposeOf(readme);
  const chips = content ? factChips(content.manifest, readme) : [];
  const files = content ? fileRows(content.manifest).length : null;
  const relation = relationText({ repo: ctx.row.repo, baseSlug: ctx.baseSlug });
  const link = (to: ModelTab) => formatRoute({ kind: 'model', repoId: ctx.repoId, slug: ctx.slug, tab: to, commit: ctx.routeCommit });
  const latestHref = formatRoute({ kind: 'model', repoId: ctx.repoId, slug: ctx.slug, tab: tab === 'versions' ? 'versions' : tab });
  return (
    <section className="c-wrap md-top" aria-label="Model">
      <div className="md-head">
        <TileAvatar owner={ctx.row.repo.owner} />
        <h1 className="h1 md-h1">
          {namespace && <span className="md-ns">{namespace}<wbr /></span>}<span className="md-name">{name}</span>
        </h1>
        {verified
          ? <span className="t-badge t-badge--verified" title="The file list matches what the publisher recorded in the registry"><Icon name="check" size={14} />Verified</span>
          : <span className="t-badge t-badge--caution" title="The file list could not be checked just now"><Icon name="alert" size={14} />Not checked</span>}
      </div>
      {purpose && <p className="md-purpose">{purpose}</p>}
      <p className="md-meta">
        Version {ctx.version}{ctx.isLatest ? '' : ` of ${ctx.latest}`} · {ctx.isLatest ? 'updated' : 'published'} {timeAgo(ctx.commit.timestamp)} · published by{' '}
        <span className="md-mono" title={ctx.row.repo.owner}>{shortHex(ctx.row.repo.owner)}</span>
        {relation && <> · {ctx.baseSlug ? <a href={formatRoute({ kind: 'model', repoId: ctx.row.repo.baseRepoId as Bytes32, slug: ctx.baseSlug, tab: 'card' })}>{relation}</a> : relation}</>}
      </p>
      {!ctx.isLatest && (
        <div className="t-notice t-notice--caution md-old" role="status">
          <Icon name="history" size={20} />
          <div>You are looking at Version {ctx.version}. <a href={latestHref}>Go to the latest, Version {ctx.latest}</a></div>
        </div>
      )}
      {chips.length > 0 && (
        <ul className="md-chips" aria-label="Facts">
          {chips.map(chip => <li key={chip.value} className="t-chip"><b>{chip.value}</b>{chip.rest && <span>{chip.rest}</span>}</li>)}
        </ul>
      )}
      <nav className="t-tabs md-tabs" aria-label="Model sections">
        <a className="t-tab" href={link('card')} aria-current={tab === 'card' ? 'page' : undefined}>Model card</a>
        <a className="t-tab" href={link('files')} aria-current={tab === 'files' ? 'page' : undefined}>Files{files !== null && <span className="count">{files}</span>}</a>
        <a className="t-tab" href={link('versions')} aria-current={tab === 'versions' ? 'page' : undefined}>Versions<span className="count">{ctx.latest}</span></a>
        <EvaluationsTab ctx={ctx} tab={tab} href={link('reputation')} />
      </nav>
    </section>
  );
}

/** Shown once this version has signed records, or while it is open. */
function EvaluationsTab({ ctx, tab, href }: { ctx: ModelContext; tab: ModelTab; href: string }) {
  const state = useLoad(hub => hub.reputation(ctx.commit.commitHash as Hex), [ctx.commit.commitHash]);
  const count = state.status === 'success'
    ? state.data.groups.reduce((n, group) => n + group.attestations.length + group.benchmarks.length, 0)
    : null;
  if (tab !== 'reputation' && !count) return null;
  return (
    <a className="t-tab" href={href} aria-current={tab === 'reputation' ? 'page' : undefined}>
      Evaluations{count ? <span className="count">{count}</span> : null}
    </a>
  );
}

/** Phones: Download and CLI stay in reach at the bottom of the screen. */
function PhoneBar({ ctx, buildIndex }: { ctx: ModelContext; buildIndex: number }) {
  const [cli, setCli] = useState(false);
  const content = ctx.content;
  const build = content?.manifest.builds[buildIndex] ?? content?.manifest.builds[0];
  if (!content || !build) return null;
  const download = buildDownload(content, build);
  const command = pullCommand(ctx.slug, content.manifest, build.id, ctx.isLatest ? undefined : ctx.version);
  return (
    <div className="md-phonebar">
      {cli && <div className="md-phonebar-cli"><Command command={command} label="pull command" /></div>}
      <div className="md-phonebar-row">
        <button className="t-btn t-btn--primary t-btn--lg" type="button" onClick={() => {
          document.getElementById('get-h')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
          if (build.sizeBytes <= 2_000_000_000) void startDownload(download);
        }}>
          <Icon name="download" size={18} />Download · {formatBytes(build.sizeBytes)}
        </button>
        <button className="t-btn t-btn--secondary t-btn--lg" type="button" aria-expanded={cli} onClick={() => setCli(value => !value)}>
          <Icon name="terminal" size={18} />CLI
        </button>
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <section className="c-wrap md-top" aria-busy="true" aria-label="Loading model">
      <div className="md-head">
        <span className="t-skel" style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)' }} />
        <span className="t-skel" style={{ width: 280, height: 30 }} />
      </div>
      <span className="t-skel md-skel-line" />
      <div className="md-chips"><span className="t-skel" style={{ width: 90, height: 28 }} /><span className="t-skel" style={{ width: 70, height: 28 }} /><span className="t-skel" style={{ width: 110, height: 28 }} /></div>
      <div className="t-tabs md-tabs"><span className="t-tab">Model card</span><span className="t-tab">Files</span><span className="t-tab">Versions</span></div>
    </section>
  );
}

function NotRegistered() {
  return (
    <section className="c-wrap p-plain" aria-labelledby="nf-h">
      <h1 id="nf-h" className="h1">No model by that name</h1>
      <p className="p-lede">Nothing is registered at this address. Names are exact, so check the spelling, or browse the list.</p>
      <div className="p-actions"><a className="t-btn t-btn--primary" href="#/models">Browse models</a></div>
    </section>
  );
}

export default function ModelPage({ repoId, slug: routeSlug, tab, commit }: ModelPageProps) {
  const repo = useLoad(hub => hub.repo(repoId as Hex), [repoId]);
  const history = useLoad(hub => hub.history(repoId as Hex), [repoId]);
  const picked = useLoad<CommitRow | null>(
    hub => (commit === undefined ? Promise.resolve({ ok: true as const, data: null }) : hub.byCommit(commit as Hex)),
    [commit],
  );
  const base = useLoad<string | null>(hub => {
    const baseId = repo.data?.repo.baseRepoId;
    if (!baseId || /^0x0+$/.test(baseId)) return Promise.resolve({ ok: true as const, data: null });
    return hub.summary(baseId as Hex).then(result => (result.ok ? { ok: true as const, data: result.data.slug } : { ok: true as const, data: null }));
  }, [repo.data?.repo.baseRepoId]);
  const [buildIndex, setBuildIndex] = useState(0);
  useEffect(() => setBuildIndex(0), [repoId, commit]);

  if (repo.status === 'loading' || (commit !== undefined && picked.status === 'loading')) return <PageSkeleton />;
  if (repo.status === 'error') {
    if (repo.error.code === 'NOT_FOUND') return <NotRegistered />;
    return <section className="c-wrap p-plain"><RegistryError onRetry={repo.reload} /></section>;
  }
  const row = repo.data;
  const slug = routeSlug ?? row.slug;
  if (!row.head) {
    return (
      <section className="c-wrap p-plain" aria-labelledby="empty-h">
        <h1 id="empty-h" className="h1">{slug}</h1>
        <p className="p-lede">This name is registered, but the publisher has not published a version yet.</p>
      </section>
    );
  }

  let shown = row.head;
  let result: ContentResult | null = row.manifest;
  let wrongCommit = false;
  if (commit !== undefined) {
    if (picked.status === 'success' && picked.data && picked.data.repoId.toLowerCase() === repoId.toLowerCase()) {
      shown = picked.data.commit;
      result = picked.data.manifest;
    } else {
      wrongCommit = true;
    }
  }
  const latest = Number(row.repo.commitCount) || Number(row.head.index) + 1;
  const version = Number(shown.index) + 1;
  const ctx: ModelContext = {
    row, repoId, slug, name: splitSlug(slug).name, commit: shown,
    content: result && result.ok ? result : null,
    contentError: result && !result.ok ? result.message : null,
    version, latest, isLatest: shown.commitHash === row.head.commitHash,
    routeCommit: shown.commitHash === row.head.commitHash ? undefined : shown.commitHash as Bytes32,
    history, baseSlug: base.data ?? null,
  };

  return (
    <div className="md-page">
      <Header ctx={ctx} tab={tab} />
      <div className="c-wrap md-body">
        {wrongCommit && (
          <div className="t-notice t-notice--caution md-tab-notice" role="status">
            <Icon name="alert" size={20} />
            <div>That version is not part of this model, so the latest version is shown.</div>
          </div>
        )}
        {tab === 'card' && <ModelCardTab ctx={ctx} buildIndex={buildIndex} onBuild={setBuildIndex} />}
        {tab === 'files' && <FilesTab ctx={ctx} />}
        {tab === 'versions' && <VersionsTab ctx={ctx} />}
        {tab === 'reputation' && (
          <Suspense fallback={<p className="md-muted" role="status">Loading evaluations…</p>}>
            <ReputationView repoId={repoId} commit={ctx.routeCommit} />
          </Suspense>
        )}
      </div>
      {tab === 'card' && <PhoneBar ctx={ctx} buildIndex={buildIndex} />}
    </div>
  );
}

/** `#/commit/<hash>`: find the commit's model and show that version. */
export function CommitRedirect({ commitHash }: { commitHash: Bytes32 }) {
  const hub = useHub();
  const state = useLoad(() => hub.byCommit(commitHash as Hex), [hub, commitHash]);
  const row = state.data;
  useEffect(() => {
    if (!row) return;
    const head = row.repo.headCommitHash.toLowerCase() === commitHash.toLowerCase();
    navigate({ kind: 'model', repoId: row.repoId as Bytes32, slug: row.slug, tab: 'card', ...(head ? {} : { commit: commitHash }) }, { replace: true });
  }, [row, commitHash]);
  if (state.status === 'error') {
    if (state.error.code === 'NOT_FOUND' || state.error.code === 'INVALID_INPUT') return <NotRegistered />;
    return <section className="c-wrap p-plain"><RegistryError onRetry={state.reload} /></section>;
  }
  return <PageSkeleton />;
}
