import { useEffect, useId, useState, type ReactNode } from 'react';
import type { RepoSummary } from '../../data';
import { navigate, modelHref, type ModelRelation, type ModelsQuery, type Network } from '../../ui';
import { AvailStrip, Icon, SkeletonRow, SlugName, TileAvatar } from '../../components/kit';
import { EmptyState, RegistryError } from '../../components/states';
import {
  NETWORK_LABELS, RELATION_FILTER_LABELS, formatLabel, relationText, timeAgo,
} from '../../model/present';
import { LIST_LIMIT, manifestOf, useManifests, useRepoList, type ManifestState } from '../../model/registry';
import { NETWORK_ORDER, RELATION_ORDER, facets, matches, needsManifest, sortRows, type Facets } from './filter';
import './models.css';

export { matches, facets, sortRows, needsManifest } from './filter';

const count = new Intl.NumberFormat('en');

function plural(n: number, one: string, many = `${one}s`) {
  return `${count.format(n)} ${n === 1 ? one : many}`;
}

/** Change the list's hash in place, so typing and ticking boxes don't flood history. */
function update(query: ModelsQuery, patch: Partial<ModelsQuery>) {
  navigate({ kind: 'models', query: { ...query, ...patch } }, { replace: true });
}

function toggle<T>(values: readonly T[] | undefined, value: T): T[] {
  const list = values ?? [];
  return list.includes(value) ? list.filter(item => item !== value) : [...list, value];
}

function RowFacts({ row, state }: { row: RepoSummary; state: ManifestState | null }) {
  const parts: ReactNode[] = [];
  if (state?.status === 'ready') {
    if (state.facts.task) parts.push(<span key="task">{state.facts.task}</span>);
    if (state.facts.size) parts.push(<span key="size">{state.facts.size}</span>);
  } else if (state?.status === 'loading') {
    parts.push(<span key="skel" aria-hidden="true"><span className="t-skel m-skel" /></span>);
  }
  if (row.head) parts.push(<span key="time">Updated {timeAgo(row.head.timestamp)}</span>);
  else parts.push(<span key="none">No versions yet</span>);
  if (state?.status === 'ready') {
    parts.push(
      <span key="avail"><span className="m-av"><AvailStrip networks={state.facts.networks} />
        {plural(state.facts.networks.size, 'network')}</span></span>,
    );
  } else if (state?.status === 'failed') {
    parts.push(
      <span key="failed" className="m-warn"><Icon name="alert" size={14} />File list could not be checked</span>,
    );
  }
  return <div className="meta">{parts}</div>;
}

export function ModelRow({ row, state }: { row: RepoSummary; state: ManifestState | null }) {
  const relation = relationText(row);
  const version = Number(row.repo.commitCount);
  return (
    <a className="t-row" href={modelHref(row.slug)} data-repo-id={row.repoId}>
      <TileAvatar owner={row.repo.owner} />
      <div className="m-txt">
        <div className="name">
          <SlugName slug={row.slug} />
          {relation && <span className="m-rel"><Icon name="branch" size={14} />{relation}</span>}
        </div>
        <RowFacts row={row} state={state} />
      </div>
      <div className="m-side">
        {version > 0 ? `Version ${version}` : ''}
        {state?.status === 'ready' && state.facts.mirror && <span className="m-mirror">Mirrored from {state.facts.mirror.site}</span>}
      </div>
    </a>
  );
}

function FilterRail({ query, counts, id }: { query: ModelsQuery; counts: Facets; id: string }) {
  const formats = [...counts.format.keys()].sort();
  return (
    <aside className="c-rail m-rail" id={id} aria-label="Filters">
      <fieldset className="c-fgroup">
        <legend><h2>Model tree</h2></legend>
        {RELATION_ORDER.map(relation => (
          <label className="c-check" key={relation}>
            <input type="checkbox" checked={query.relation?.includes(relation) ?? false}
              onChange={() => update(query, { relation: toggle(query.relation, relation) })} />
            {RELATION_FILTER_LABELS[relation]}<span className="n">{count.format(counts.relation.get(relation) ?? 0)}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="c-fgroup">
        <legend><h2>Availability</h2></legend>
        <p className="m-note">Networks that hold a copy of every file listed.</p>
        {NETWORK_ORDER.map(network => (
          <label className="c-check" key={network}>
            <input type="checkbox" checked={query.net?.includes(network) ?? false}
              onChange={() => update(query, { net: toggle<Network>(query.net, network) })} />
            Kept on {NETWORK_LABELS[network]}<span className="n">{count.format(counts.net.get(network) ?? 0)}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="c-fgroup">
        <legend><h2>Format</h2></legend>
        {formats.length === 0 && <p className="m-note">{counts.pending ? 'Reading file lists…' : 'No formats listed yet.'}</p>}
        {formats.map(format => (
          <label className="c-check" key={format}>
            <input type="checkbox" checked={query.format?.includes(format) ?? false}
              onChange={() => update(query, { format: toggle(query.format, format) })} />
            {formatLabel(format)}<span className="n">{count.format(counts.format.get(format) ?? 0)}</span>
          </label>
        ))}
        {/* A selected format that no loaded model has still shows, so it can be cleared. */}
        {(query.format ?? []).filter(format => !counts.format.has(format)).map(format => (
          <label className="c-check" key={format}>
            <input type="checkbox" checked onChange={() => update(query, { format: toggle(query.format, format) })} />
            {formatLabel(format)}<span className="n">0</span>
          </label>
        ))}
      </fieldset>
    </aside>
  );
}

interface Chip { key: string; label: string; remove: Partial<ModelsQuery> }

function activeChips(query: ModelsQuery): Chip[] {
  const chips: Chip[] = [];
  if (query.q) chips.push({ key: 'q', label: `Name: ${query.q}`, remove: { q: undefined } });
  for (const relation of query.relation ?? []) {
    chips.push({ key: `r-${relation}`, label: RELATION_FILTER_LABELS[relation], remove: { relation: query.relation?.filter(r => r !== relation) } });
  }
  for (const network of query.net ?? []) {
    chips.push({ key: `n-${network}`, label: `Kept on ${NETWORK_LABELS[network]}`, remove: { net: query.net?.filter(n => n !== network) } });
  }
  for (const format of query.format ?? []) {
    chips.push({ key: `f-${format}`, label: formatLabel(format), remove: { format: query.format?.filter(f => f !== format) } });
  }
  return chips;
}

function NameFilter({ query }: { query: ModelsQuery }) {
  const [value, setValue] = useState(query.q ?? '');
  useEffect(() => {
    // Follow outside changes (chips, header search) without undoing what is being typed.
    setValue(current => (current.trim() === (query.q ?? '') ? current : query.q ?? ''));
  }, [query.q]);
  return (
    <label className="t-search m-name">
      <Icon name="search" />
      <input type="search" value={value} placeholder="Filter by name" aria-label="Filter models by name"
        autoComplete="off" spellCheck={false}
        onChange={event => { setValue(event.target.value); update(query, { q: event.target.value.trim() || undefined }); }} />
    </label>
  );
}

function Loading() {
  return (
    <>
      <p className="m-note m-status" role="status">Reading the registry…</p>
      <div className="c-list" aria-busy="true" aria-label="Loading models">
        <SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow />
      </div>
    </>
  );
}

/** Models list (`#/models`): every repository in the registry, filtered and sorted in the browser. */
export default function ModelsView({ query }: { query: ModelsQuery }) {
  const load = useRepoList();
  const rows = load.data?.rows ?? null;
  const manifests = useManifests(rows);
  const [railOpen, setRailOpen] = useState(false);
  const railId = useId();

  const all = rows ?? [];
  const counts = facets(all, manifests);
  const shown = sortRows(all.filter(row => matches(row, manifests, query)), query.sort);
  const chips = activeChips(query);
  const total = load.data ? Number(load.data.total) : null;

  let body: ReactNode;
  if (load.status === 'loading') {
    body = <Loading />;
  } else if (load.status === 'error') {
    body = <RegistryError onRetry={load.reload} />;
  } else if (all.length === 0) {
    body = (
      <EmptyState title="No models published yet."
        action={<a className="t-btn t-btn--secondary" href="#/publish">See how to publish one</a>}>
        The registry is empty. Models appear here as soon as their first version is recorded.
      </EmptyState>
    );
  } else if (shown.length === 0) {
    const waiting = needsManifest(query) && counts.pending > 0;
    body = waiting ? <Loading /> : (
      <EmptyState title="No models match these filters."
        action={<button className="t-btn t-btn--secondary" type="button"
          onClick={() => navigate({ kind: 'models', query: { sort: query.sort } }, { replace: true })}>Clear all filters</button>}>
        {plural(all.length, 'model')} {all.length === 1 ? 'is' : 'are'} in the registry. Try fewer filters or a shorter name.
      </EmptyState>
    );
  } else {
    body = (
      <div className="c-list">
        {shown.map(row => <ModelRow key={row.repoId} row={row} state={manifestOf(manifests, row)} />)}
      </div>
    );
  }

  return (
    <div className="c-wrap m-page">
      <div className="m-title">
        <h1 className="h1">Models {total !== null && <span className="m-count">{count.format(total)}</span>}</h1>
        <div className="m-tools">
          <NameFilter query={query} />
          <label className="m-sel">Sort
            <select value={query.sort ?? 'updated'} onChange={event => update(query, { sort: event.target.value === 'name' ? 'name' : undefined })}>
              <option value="updated">Recently updated</option>
              <option value="name">Name</option>
            </select>
            <Icon name="chevronDown" size={16} />
          </label>
          <button className="t-btn t-btn--secondary m-fbtn" type="button" aria-expanded={railOpen} aria-controls={railId}
            onClick={() => setRailOpen(open => !open)}>
            <Icon name="filter" size={16} />Filters
          </button>
        </div>
      </div>
      <div className={`c-split${railOpen ? ' m-rail-open' : ''}`}>
        <FilterRail query={query} counts={counts} id={railId} />
        <div className="c-main">
          <div className="m-active">
            {chips.length > 0 && <span className="label m-active-label">Active filters</span>}
            {chips.map(chip => (
              <button key={chip.key} className="t-chip" type="button" aria-label={`Remove filter: ${chip.label}`}
                onClick={() => update(query, chip.remove)}>
                {chip.label}<Icon name="close" size={14} />
              </button>
            ))}
            {chips.length > 0 && (
              <button className="m-clear" type="button"
                onClick={() => navigate({ kind: 'models', query: { sort: query.sort } }, { replace: true })}>Clear all</button>
            )}
            {load.status === 'success' && all.length > 0 && (
              <span className="m-note m-total" role="status">
                {shown.length === all.length ? plural(all.length, 'model') : `${count.format(shown.length)} of ${plural(all.length, 'model')}`}
                {counts.pending > 0 && ' · checking file lists'}
              </span>
            )}
          </div>
          {body}
          {total !== null && total > LIST_LIMIT && (
            <p className="m-note m-more">Showing the first {count.format(LIST_LIMIT)} of {count.format(total)} models. Search narrows these.</p>
          )}
          <div className="m-foot">
            <p className="ui">Can't find a model? Anyone can publish or mirror one, and it shows up here as soon as it is recorded.
              {' '}<a href="#/docs">Read the quickstart</a>.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export type { ModelRelation };
