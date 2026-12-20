import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Transport } from 'viem';
import { createHub, HubProvider, useLoad, type Hub } from './data';
import { rpcCandidates, settings as defaultSettings, type Settings } from './settings';
import { openCache, type Cache } from './storage';
import {
  AsyncState, formatRoute, isLegacyHash, navigate, Notice, useRoute, MODEL_TABS, type ModelTab, type Route,
} from './ui';
import { Footer, Header, RpcProvider, type RpcChoice } from './shell/Shell';
import HomeView from './views/home';
import ModelsView from './views/models';
import { DatasetsView, PublishView } from './views/pages';

// Pages away from Home and the list load on first visit, so the first paint stays small.
const DocsView = lazy(() => import('./views/docs'));
const StorageView = lazy(() => import('./views/storage'));
const ModelCardView = lazy(() => import('./views/card'));
const CommitView = lazy(() => import('./views/card').then(module => ({ default: module.CommitView })));
const FilesView = lazy(() => import('./views/files'));
const ReputationView = lazy(() => import('./views/reputation'));
const StakingView = lazy(() => import('./views/staking'));

/**
 * Application options. Production renders `<App />`, which opens IndexedDB and
 * reads Sepolia through viem's HTTP transport. The remaining fields are test
 * seams: an RPC transport, a gateway fetch, a pre-opened cache, and settings.
 */
export interface AppOptions {
  readonly transport?: Transport;
  readonly fetch?: typeof globalThis.fetch;
  readonly cache?: Cache;
  readonly settings?: Settings;
}

type HubState = { status: 'opening' } | { status: 'ready'; hub: Hub } | { status: 'failed' };

const TAB_LABELS: Record<ModelTab, string> = { card: 'Model card', files: 'Files', reputation: 'Reputation' };

/** Open the cache and build the hub once per option set. Closes a cache it opened. */
function useHubState({ transport, fetch, cache, settings: config = defaultSettings }: AppOptions): HubState {
  const [state, setState] = useState<HubState>({ status: 'opening' });

  useEffect(() => {
    let active = true;
    let owned: Cache | undefined;
    (async () => {
      try {
        const store = cache ?? await openCache();
        if (!active) {
          if (!cache) store.close();
          return;
        }
        owned = cache ? undefined : store;
        setState({ status: 'ready', hub: createHub({ settings: config, cache: store, transport, fetch }) });
      } catch {
        if (active) setState({ status: 'failed' });
      }
    })();
    return () => {
      active = false;
      owned?.close();
      owned = undefined;
    };
  }, [cache, config, transport, fetch]);

  return state;
}

/**
 * Old `#/model/<repoId>` links still work. Once the slug is known the address
 * bar is rewritten to the readable `#/m/<slug>` form, without a history entry.
 */
function useReadableModelUrl(route: Extract<Route, { kind: 'model' }>) {
  const load = useLoad(hub => (route.slug ? Promise.resolve({ ok: true as const, data: null }) : hub.summary(route.repoId)),
    [route.repoId, route.slug]);
  const slug = route.slug ?? load.data?.slug;
  useEffect(() => {
    if (route.slug || !slug) return;
    const next = formatRoute({ ...route, slug });
    if (next.startsWith('#/m/') && next !== window.location.hash) navigate({ ...route, slug }, { replace: true });
  }, [route, slug]);
  return slug;
}

function ModelPage({ route }: { route: Extract<Route, { kind: 'model' }> }) {
  const { repoId, tab, commit } = route;
  const slug = useReadableModelUrl(route);
  return (
    <section className="model-page c-wrap" aria-label="Model">
      <nav aria-label="Model sections" className="ui-kit ui-tablist model-tabs">
        {MODEL_TABS.map(id => (
          <a key={id} className="ui-tab" href={formatRoute({ kind: 'model', repoId, slug, tab: id, commit })}
            aria-current={id === tab ? 'page' : undefined}>
            {TAB_LABELS[id]}
          </a>
        ))}
      </nav>
      {tab === 'card' && <ModelCardView repoId={repoId} commit={commit} />}
      {tab === 'files' && <FilesView repoId={repoId} commit={commit} />}
      {tab === 'reputation' && <ReputationView repoId={repoId} commit={commit} />}
    </section>
  );
}

function NotFound({ hash }: { hash: string }) {
  return (
    <section className="c-wrap p-plain" aria-labelledby="not-found-title">
      <h1 id="not-found-title" className="h1">Page not found</h1>
      <p className="p-lede">Nothing lives at <code className="p-inline-code">{hash || '#/'}</code>. The link may be old or mistyped.</p>
      <div className="p-actions">
        <a className="t-btn t-btn--primary" href="#/models">Browse models</a>
        <a className="t-btn t-btn--secondary" href="#/">Go to the home page</a>
      </div>
    </section>
  );
}

function Page({ route }: { route: Route }) {
  switch (route.kind) {
    case 'home':
      return <HomeView />;
    case 'models':
      return <ModelsView query={route.query} />;
    case 'model':
      return <ModelPage route={route} />;
    case 'commit':
      return <div className="c-wrap model-page"><CommitView commitHash={route.commitHash} /></div>;
    case 'datasets':
      return <DatasetsView />;
    case 'storage':
      return <StorageView />;
    case 'docs':
      return <DocsView section={route.section} />;
    case 'publish':
      return <PublishView />;
    case 'staking':
      return <div className="c-wrap staking-page"><StakingView /></div>;
    case 'notFound':
      return <NotFound hash={route.hash} />;
  }
}

const TITLES: Partial<Record<Route['kind'], string>> = {
  models: 'Models', datasets: 'Datasets', storage: 'Storage', docs: 'Docs', publish: 'Publish',
  staking: 'Security bonds', commit: 'Version', notFound: 'Page not found',
};

function titleOf(route: Route): string {
  if (route.kind === 'home') return 'Tessera · Open models, held by everyone';
  if (route.kind === 'model') return `${route.slug ?? 'Model'} · Tessera`;
  return `${TITLES[route.kind] ?? 'Tessera'} · Tessera`;
}

export default function App(options: AppOptions = {}) {
  const route = useRoute();
  const base = options.settings ?? defaultSettings;
  const candidates = useMemo(() => rpcCandidates(base), [base]);
  const [rpcIndex, setRpcIndex] = useState(0);
  const config = useMemo(() => (rpcIndex === 0 ? base : { ...base, rpcUrl: candidates[rpcIndex] }), [base, candidates, rpcIndex]);
  const state = useHubState({ ...options, settings: config });
  const rpc: RpcChoice = useMemo(() => ({
    url: config.rpcUrl,
    index: rpcIndex,
    count: candidates.length,
    next: () => setRpcIndex(index => (index + 1) % candidates.length),
  }), [config.rpcUrl, rpcIndex, candidates.length]);

  // Old explorer links (#/?relation=…) open the models list under its new address.
  useEffect(() => {
    if (isLegacyHash(window.location.hash)) navigate(route, { replace: true });
  }, [route]);

  // A new page starts at the top, and keyboard users start at its content.
  const main = useRef<HTMLElement>(null);
  const kind = route.kind === 'model' ? `model:${route.repoId}` : route.kind;
  const previous = useRef(kind);
  useEffect(() => {
    document.title = titleOf(route);
  }, [route]);
  useEffect(() => {
    if (previous.current === kind) return;
    previous.current = kind;
    // A docs link to a section scrolls there itself.
    if (route.kind === 'docs' && route.section) return;
    window.scrollTo?.(0, 0);
    main.current?.focus({ preventScroll: true });
    // Only a change of page counts, not a change of filters on the same page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  return (
    <div className="tsr app-shell">
      <a className="c-skip" href="#/" onClick={event => { event.preventDefault(); main.current?.focus(); }}>Skip to content</a>
      <Header route={route} />
      <main ref={main} tabIndex={-1} className="c-page">
        {state.status === 'opening' && <div className="c-wrap p-plain"><AsyncState status="loading" message="Opening Tessera…" /></div>}
        {state.status === 'failed' && (
          <div className="c-wrap p-plain">
            <Notice tone="warning" title="Tessera could not start">
              This browser could not open its local cache. Reload the page to try again.
            </Notice>
          </div>
        )}
        {state.status === 'ready' && (
          <RpcProvider value={rpc}>
            <HubProvider hub={state.hub}>
              <Suspense fallback={<div className="c-wrap p-plain"><AsyncState status="loading" message="Loading…" /></div>}>
                <Page route={route} />
              </Suspense>
            </HubProvider>
          </RpcProvider>
        )}
      </main>
      <Footer />
    </div>
  );
}
