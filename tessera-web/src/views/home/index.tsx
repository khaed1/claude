import type { RepoSummary } from '../../data';
import { modelHref } from '../../ui';
import { AvailStrip, Command, Icon, SlugName, TileAvatar, availabilityText } from '../../components/kit';
import { RegistryError } from '../../components/states';
import { licenseLabel, relationText, timeAgo } from '../../model/present';
import { byRecent, manifestOf, useManifests, useRepoList, type ManifestState } from '../../model/registry';
import { PRICES } from '../storage/prices';
import { EXAMPLE_SLUG } from '../../model/examples';
import './home.css';

/** The model the hero card shows: SmolLM2-135M when it is registered, else the newest with a version. */
export function pickFeatured(rows: readonly RepoSummary[]): RepoSummary | null {
  return rows.find(row => /smollm2-135m/i.test(row.slug) && row.head)
    ?? [...rows].sort(byRecent).find(row => row.head) ?? null;
}

const PIECE_LIMIT = 24;

function FeaturedCard({ row, state }: { row: RepoSummary; state: ManifestState | null }) {
  const ready = state?.status === 'ready' ? state : null;
  const facts = ready?.facts;
  const files = facts?.files ?? 0;
  const meta = [facts?.task, facts?.size, facts ? licenseLabel(facts.license) : null]
    .filter(Boolean).join(' · ');
  const version = Number(row.repo.commitCount);
  return (
    <article className="t-panel h-card" aria-label={`Featured model: ${row.slug}`}>
      <div className="h-card-head">
        <TileAvatar owner={row.repo.owner} />
        <div className="h-card-title">
          <a className="h-card-name" href={modelHref(row.slug)}><SlugName slug={row.slug} /></a>
          <div className="h-card-meta">
            {meta || (state?.status === 'loading' ? <span className="t-skel h-skel-line" aria-hidden="true" /> : relationText(row) ?? 'Model')}
          </div>
        </div>
        {ready && <span className="t-badge t-badge--verified" title="The file list matches the registry record"><Icon name="check" size={14} />Verified</span>}
      </div>
      <div className="h-card-body">
        {ready && facts ? (
          <>
            <div className="h-card-line"><span>{files === 1 ? '1 file' : `${files} files`}, each with its own fingerprint</span>
              {facts.size && <span className="h-card-size">{facts.size}</span>}</div>
            <div className="h-pieces" role="img" aria-label={`${files} files listed in the registry`}
              style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(files, 1), 15)}, minmax(0, 1fr))` }}>
              {Array.from({ length: Math.min(files, PIECE_LIMIT) }, (_, i) => <i key={i} />)}
            </div>
            <p className="h-card-note">
              {facts.mirror ? `Mirrored from ${facts.mirror.site} (${facts.mirror.name}). ` : ''}
              Every file is checked against the publisher's fingerprint before you use it.
            </p>
          </>
        ) : state?.status === 'failed' ? (
          <p className="h-card-note h-warn"><Icon name="alert" size={16} />The file list could not be checked just now. The model page shows the details.</p>
        ) : (
          <div aria-busy="true" aria-label="Reading the file list" className="h-card-wait">
            <span className="t-skel h-skel-line" /><span className="t-skel h-skel-bar" /><span className="t-skel h-skel-line short" />
          </div>
        )}
      </div>
      <div className="h-card-foot">
        {facts && <span className="h-avail"><AvailStrip networks={facts.networks} />{availabilityText(facts.networks)}</span>}
        <span>Version {version}{row.head ? ` · updated ${timeAgo(row.head.timestamp)}` : ''}</span>
        <a className="h-card-open" href={modelHref(row.slug)}>Open model<Icon name="arrowRight" size={16} /></a>
      </div>
    </article>
  );
}

function FeaturedSkeleton() {
  return (
    <div className="t-panel h-card" aria-busy="true" aria-label="Loading a model from the registry">
      <div className="h-card-head">
        <span className="t-skel" style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)' }} />
        <div className="h-card-title"><span className="t-skel h-skel-line" /><span className="t-skel h-skel-line short" /></div>
      </div>
      <div className="h-card-body h-card-wait"><span className="t-skel h-skel-bar" /><span className="t-skel h-skel-line" /></div>
      <div className="h-card-foot"><span className="t-skel h-skel-line short" /></div>
    </div>
  );
}

function miniMeta(row: RepoSummary, state: ManifestState | null): string {
  const parts: string[] = [];
  const relation = relationText(row);
  if (state?.status === 'ready') {
    if (state.facts.mirror) parts.push(`Mirrored from ${state.facts.mirror.site}`);
    else if (relation) parts.push(relation);
    else if (state.facts.task) parts.push(state.facts.task);
    if (state.facts.size) parts.push(state.facts.size);
  } else if (relation) {
    parts.push(relation);
  }
  parts.push(row.head ? timeAgo(row.head.timestamp) : 'no versions yet');
  return parts.join(' · ');
}

function MiniList({ rows, manifests }: { rows: RepoSummary[]; manifests: ReturnType<typeof useManifests> }) {
  return (
    <div className="c-list">
      {rows.map(row => {
        return (
          <a key={row.repoId} className="h-mini" href={modelHref(row.slug)}>
            <TileAvatar owner={row.repo.owner} small />
            <div className="h-mini-txt">
              <div className="n"><SlugName slug={row.slug} /></div>
              <div className="m">{miniMeta(row, manifestOf(manifests, row))}</div>
            </div>
          </a>
        );
      })}
    </div>
  );
}

/** Registry data for Home: the hero card and the recent lists. */
function useRecent() {
  const load = useRepoList();
  const rows = load.data ? [...load.data.rows].sort(byRecent) : null;
  const manifests = useManifests(rows);
  const featured = rows ? pickFeatured(rows) : null;
  const latest = rows?.slice(0, 5) ?? [];
  const archived = rows?.filter(row => row.slug.startsWith('archive/')).slice(0, 5) ?? [];

  const hero = load.status === 'loading' ? <FeaturedSkeleton />
    : load.status === 'error' ? <RegistryError onRetry={load.reload} compact />
    : featured ? <FeaturedCard row={featured} state={manifestOf(manifests, featured)} />
    : null;

  return { hero, featured, list: (
    <section className="c-wrap c-sec" aria-labelledby="recent-title">
      <div className="c-h"><h2 className="h2" id="recent-title">Recently published</h2><a href="#/models" className="h-all">All models</a></div>
      {load.status === 'loading' && <p className="m-note" role="status">Reading the registry…</p>}
      {load.status === 'success' && (
        <div className="h-trend">
          <div>
            <h3 className="h3 h-col">Models</h3>
            {latest.length ? <MiniList rows={latest} manifests={manifests} /> : (
              <div className="c-list h-empty"><p>No models yet. The first one published shows here.</p></div>
            )}
          </div>
          <div>
            <h3 className="h3 h-col">Datasets</h3>
            <div className="c-list h-empty">
              <p><strong>No datasets yet.</strong> The registry can't tell a dataset from a model until the next release.</p>
              <a href="#/datasets">How datasets will work</a>
            </div>
          </div>
          <div>
            <h3 className="h3 h-col">Just archived</h3>
            {archived.length ? <MiniList rows={archived} manifests={manifests} /> : (
              <div className="c-list h-empty"><p>No mirrored models yet.</p></div>
            )}
          </div>
        </div>
      )}
    </section>
  ) };
}

const POINTS: [string, string][] = [
  ['No account', 'Browse and download without signing up. Publishing needs a wallet, nothing else: no email, no ID check.'],
  ['No takedown button', 'Copies sit on BitTorrent, IPFS, Filecoin and Arweave. If one goes away, the others still serve the same files.'],
  ['Every file checked', "The publisher's fingerprint for each file is recorded in a public registry. Your download is checked against it, piece by piece."],
  ['History that can\'t be rewritten', 'Every version stays reachable. You can always get back the exact weights a paper or product used.'],
];

/** Home (`#/`). */
export default function HomeView() {
  const { hero, featured, list } = useRecent();
  const slug = featured?.slug ?? EXAMPLE_SLUG;
  return (
    <>
      <section className="c-wrap h-hero">
        <div className="h-hero-copy">
          <h1 className="display h-title">Open models, held by everyone.</h1>
          <p className="h-lede">Download and publish AI models with no account. Each model is split into pieces, copied across several storage networks and recorded in a public registry, so no company can take it down, and every file is checked before you run it.</p>
          <div className="p-actions">
            <a className="t-btn t-btn--primary t-btn--lg" href="#/models">Browse models</a>
            <a className="t-btn t-btn--secondary t-btn--lg" href="#/publish">Publish a model</a>
          </div>
          <p className="h-small">No sign-up. No API key. Works from your browser or <code>pip install tessera-hub</code>.</p>
        </div>
        <div className="h-hero-card">{hero}</div>
      </section>

      {list}

      <section className="c-wrap c-sec h-why">
        <div className="h-why-head">
          <h2 className="display-sm">Built so nobody can pull the plug</h2>
          <p>A model on Tessera doesn't live on one company's servers. It lives in many places at once, and anyone can add another copy.</p>
        </div>
        <dl className="h-points">
          {POINTS.map(([title, text]) => <div key={title}><dt className="h3">{title}</dt><dd>{text}</dd></div>)}
        </dl>
      </section>

      <section className="c-wrap c-sec">
        <div className="t-panel h-cli">
          <div className="h-cli-copy">
            <h2 className="h2">Pull any model from your terminal</h2>
            <p>The command-line tool finds a working copy, checks every file against the registry and saves it where you choose. It needs Python 3.11 or newer.</p>
            <a href="#/docs">Read the quickstart</a>
          </div>
          <div className="h-cli-cmds">
            <Command command="pip install tessera-hub" label="install command" />
            <Command command={`tessera pull ${slug}`} label="pull command" />
          </div>
        </div>
      </section>

      <section className="c-wrap c-sec">
        <div className="c-h"><h2 className="h2">Keep a model alive</h2><a href="#/storage" className="h-all">How storage works</a></div>
        <div className="h-plans">
          <div className="t-panel">
            <div className="h-plan-head"><h3 className="h3">Seed it</h3><span>Free</span></div>
            <p>Share it over BitTorrent and IPFS from your own machine. Lasts as long as someone seeds it.</p>
          </div>
          <div className="t-panel">
            <div className="h-plan-head"><h3 className="h3">Pay per month</h3><span>{PRICES.filecoin.short}</span></div>
            <p>Storage providers on Filecoin keep it and post a proof on chain every day that they still hold it. {PRICES.filecoin.note}</p>
          </div>
          <div className="t-panel">
            <div className="h-plan-head"><h3 className="h3">Pay once</h3><span>{PRICES.arweave.short}</span></div>
            <p>Arweave stores it for good with a single payment. Best for small files, model cards and the versions that matter most.</p>
          </div>
        </div>
        <p className="h-plans-note">Paid plans open in a later release. Prices are December 2026 network prices, not Tessera fees.</p>
      </section>
    </>
  );
}
