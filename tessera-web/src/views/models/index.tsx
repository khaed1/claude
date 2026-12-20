import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { RepoSummary } from '../../data';
import { navigate, modelHref, MODEL_SORTS, type ModelRelation, type ModelSort, type ModelsQuery } from '../../ui';
import { AvailStrip, Icon, SkeletonRow, SlugName, TileAvatar } from '../../components/kit';
import { EmptyState, RegistryError } from '../../components/states';
import { relationText, timeAgo } from '../../model/present';
import { MEMORY_OVERHEAD } from '../../model/catalog';
import { LIST_LIMIT, manifestOf, useManifests, useRepoList, type ManifestState } from '../../model/registry';
import {
  activeChips, bestRemoval, cleared, facets, labelOf, matches, needsManifest, optionsOf, sortRows, toggleValue,
  type Facets, type Group,
} from './filter';
import './models.css';

export { matches, facets, sortRows, needsManifest } from './filter';

const count = new Intl.NumberFormat('en');

function plural(n: number, one: string, many = `${one}s`) {
  return `${count.format(n)} ${n === 1 ? one : many}`;
}

/** Change the list's hash in place, so typing and ticking boxes don't flood history. */
function replace(query: ModelsQuery) {
  navigate({ kind: 'models', query }, { replace: true });
}

/** Filter changes get their own history entry, so Back undoes them. */
function go(query: ModelsQuery) {
  navigate({ kind: 'models', query });
}

const SORT_LABELS: Record<ModelSort, string> = {
  updated: 'Recently updated',
  name: 'Name',
  copies: 'Most copies',
  largest: 'Largest first',
  smallest: 'Smallest first',
};

function RowFacts({ row, state }: { row: RepoSummary; state: ManifestState | null }) {
  const parts: ReactNode[] = [];
  if (state?.status === 'ready') {
    const { facts } = state;
    if (facts.task) parts.push(<span key="task">{facts.task}</span>);
    if (facts.paramsText) parts.push(<span key="params">{facts.paramsText} params</span>);
    if (facts.size) parts.push(<span key="size">{facts.size}</span>);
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

interface GroupProps {
  group: Group;
  title: string;
  query: ModelsQuery;
  counts: Facets;
  /** Pills (single line choices) or checkboxes. */
  pills?: boolean;
  /** Show this many options, then "+N more". */
  limit?: number;
  note?: ReactNode;
}

function isOn(query: ModelsQuery, group: Group, value: string): boolean {
  const current = query[group];
  return Array.isArray(current) ? current.map(String).includes(value) : current !== undefined && String(current) === value;
}

function FilterGroup({ group, title, query, counts, pills, limit = Infinity, note }: GroupProps) {
  const [open, setOpen] = useState(false);
  const headingId = useId();
  const options = optionsOf(group, counts, query);
  if (options.length === 0) return null;
  // Selected values always show, even past the limit.
  const visible = open ? options : options.filter((value, i) => i < limit || isOn(query, group, value));
  const hidden = options.length - visible.length;
  const n = (value: string) => count.format(counts.counts[group].get(value) ?? 0);
  return (
    <div className="c-fgroup" role="group" aria-labelledby={headingId}>
      <h3 id={headingId}>{title}</h3>
      {note}
      {pills ? (
        <div className="chips">
          {visible.map(value => (
            <button key={value} className="t-chip" type="button" aria-pressed={isOn(query, group, value)}
              onClick={() => go(toggleValue(query, group, value))}>
              {labelOf(group, value)}<span className="n">{n(value)}</span>
            </button>
          ))}
        </div>
      ) : visible.map(value => (
        <label className="c-check" key={value}>
          <input type="checkbox" checked={isOn(query, group, value)} onChange={() => go(toggleValue(query, group, value))} />
          {labelOf(group, value)}<span className="n">{n(value)}</span>
        </label>
      ))}
      {(hidden > 0 || open) && options.length > limit && (
        <button className="m-more-btn" type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>
          {open ? 'Show fewer' : `+${count.format(hidden)} more`}
        </button>
      )}
    </div>
  );
}

function FilterRail({ query, counts, id, open, onClose, shown }: {
  query: ModelsQuery; counts: Facets; id: string; open: boolean; onClose: () => void; shown: number;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.documentElement.classList.add('m-locked');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('m-locked');
    };
  }, [open, onClose]);

  const reading = counts.pending > 0;
  const nothing = !reading && GROUPS_WITH_DATA.every(group => counts.all[group].size === 0);
  return (
    <aside className={`c-rail m-rail${open ? ' is-open' : ''}`} id={id} aria-label="Filters"
      {...(open ? { role: 'dialog', 'aria-modal': true } : {})}>
      <div className="m-sheet-head">
        <h2 className="h3">Filters</h2>
        <button ref={close} className="t-btn t-btn--ghost t-btn--sm" type="button" onClick={onClose} aria-label="Close filters">
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="m-sheet-body">
        <FilterGroup group="task" title="Task" query={query} counts={counts} pills limit={8} />
        <FilterGroup group="mem" title="Runs on" query={query} counts={counts} pills
          note={<p className="m-note m-gnote">Memory on your GPU or Mac, estimated as the smallest build
            plus {Math.round((MEMORY_OVERHEAD - 1) * 100)}% (or the publisher's stated minimum).</p>} />
        <FilterGroup group="params" title="Parameters" query={query} counts={counts} pills />
        <FilterGroup group="format" title="Format" query={query} counts={counts} limit={6} />
        <FilterGroup group="license" title="Licence" query={query} counts={counts} limit={5} />
        <FilterGroup group="lang" title="Language" query={query} counts={counts} limit={5} />
        <FilterGroup group="relation" title="Model tree" query={query} counts={counts} />
        <AvailabilityGroup query={query} counts={counts} />
        {reading && <p className="m-note m-rail-wait" role="status">More filters appear as file lists are read.</p>}
        {nothing && <p className="m-note">No model states its task, size or licence yet.</p>}
      </div>
      <div className="m-sheet-foot">
        <button className="t-btn t-btn--primary" type="button" onClick={onClose}>Show {plural(shown, 'model')}</button>
      </div>
    </aside>
  );
}

const GROUPS_WITH_DATA: readonly Group[] = ['task', 'mem', 'params', 'format', 'license', 'lang'];

/** Availability: "On 3+ networks" and each network, under one heading. */
function AvailabilityGroup({ query, counts }: { query: ModelsQuery; counts: Facets }) {
  const headingId = useId();
  const options: [Group, string][] = [
    ...optionsOf('copies', counts, query).map((value): [Group, string] => ['copies', value]),
    ...optionsOf('net', counts, query).map((value): [Group, string] => ['net', value]),
  ];
  if (options.length === 0) return null;
  return (
    <div className="c-fgroup" role="group" aria-labelledby={headingId}>
      <h3 id={headingId}>Availability</h3>
      <p className="m-note m-gnote">Networks that hold a copy of every file listed.</p>
      {options.map(([group, value]) => (
        <label className="c-check" key={`${group}-${value}`}>
          <input type="checkbox" checked={isOn(query, group, value)} onChange={() => go(toggleValue(query, group, value))} />
          {labelOf(group, value)}<span className="n">{count.format(counts.counts[group].get(value) ?? 0)}</span>
        </label>
      ))}
    </div>
  );
}

function SearchFilter({ query }: { query: ModelsQuery }) {
  const [value, setValue] = useState(query.q ?? '');
  useEffect(() => {
    // Follow outside changes (chips, header search) without undoing what is being typed.
    setValue(current => (current.trim() === (query.q ?? '') ? current : query.q ?? ''));
  }, [query.q]);
  return (
    <label className="t-search m-name">
      <Icon name="search" />
      <input type="search" value={value} placeholder="Filter by name, task or tag" aria-label="Filter models"
        autoComplete="off" spellCheck={false}
        onChange={event => { setValue(event.target.value); replace({ ...query, q: event.target.value.trim() || undefined }); }} />
    </label>
  );
}

function Loading({ text = 'Reading the registry…' }: { text?: string }) {
  return (
    <>
      <p className="m-note m-status" role="status">{text}</p>
      <div className="c-list" aria-busy="true" aria-label="Loading models">
        <SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow />
      </div>
    </>
  );
}

function NoMatch({ rows, manifests, query }: { rows: readonly RepoSummary[]; manifests: ReadonlyMap<string, ManifestState>; query: ModelsQuery }) {
  const best = bestRemoval(rows, manifests, query);
  return (
    <EmptyState title="No models match these filters."
      action={(
        <div className="m-empty-actions">
          {best && (
            <button className="t-btn t-btn--secondary" type="button" onClick={() => go(best.chip.without)}>
              Remove ‘{best.chip.label}’
            </button>
          )}
          <button className={best ? 'm-clear' : 't-btn t-btn--secondary'} type="button" onClick={() => go(cleared(query))}>
            Clear all filters
          </button>
        </div>
      )}>
      {best
        ? <>Without ‘{best.chip.label}’, {plural(best.count, 'model')} {best.count === 1 ? 'matches' : 'match'}.</>
        : <>{plural(rows.length, 'model')} {rows.length === 1 ? 'is' : 'are'} in the registry. Try fewer filters or a shorter search.</>}
    </EmptyState>
  );
}

/** Models list (`#/models`): every repository in the registry, filtered and sorted in the browser. */
export default function ModelsView({ query }: { query: ModelsQuery }) {
  const load = useRepoList();
  const rows = load.data?.rows ?? null;
  const manifests = useManifests(rows);
  const [sheetOpen, setSheetOpen] = useState(false);
  const railId = useId();

  const all = rows ?? [];
  const counts = facets(all, manifests, query);
  const shown = sortRows(all.filter(row => matches(row, manifests, query)), query.sort, manifests);
  const chips = activeChips(query);
  const filterCount = chips.filter(chip => chip.key !== 'q').length;
  const total = load.data ? Number(load.data.total) : null;
  const read = counts.readable - counts.pending;
  const closeSheet = useRef(() => setSheetOpen(false)).current;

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
    const waiting = (needsManifest(query) || Boolean(query.q)) && counts.pending > 0;
    body = waiting
      ? <Loading text={`Reading ${count.format(read)} of ${plural(counts.readable, 'model')}…`} />
      : <NoMatch rows={all} manifests={manifests} query={query} />;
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
          <SearchFilter query={query} />
          <label className="m-sel">Sort
            <select value={query.sort ?? 'updated'}
              onChange={event => replace({ ...query, sort: event.target.value === 'updated' ? undefined : event.target.value as ModelSort })}>
              {MODEL_SORTS.map(sort => <option key={sort} value={sort}>{SORT_LABELS[sort]}</option>)}
            </select>
            <Icon name="chevronDown" size={16} />
          </label>
          <button className="t-btn t-btn--secondary m-fbtn" type="button" aria-expanded={sheetOpen} aria-controls={railId}
            onClick={() => setSheetOpen(true)}>
            <Icon name="filter" size={16} />Filters{filterCount > 0 ? ` (${filterCount})` : ''}
          </button>
        </div>
      </div>
      <div className="c-split">
        {sheetOpen && <div className="m-scrim" aria-hidden="true" onClick={closeSheet} />}
        <FilterRail query={query} counts={counts} id={railId} open={sheetOpen} onClose={closeSheet} shown={shown.length} />
        <div className="c-main">
          <div className="m-active">
            {chips.length > 0 && <span className="label m-active-label">Active filters</span>}
            {chips.map(chip => (
              <button key={chip.key} className="t-chip" type="button" aria-label={`Remove filter: ${chip.label}`}
                onClick={() => go(chip.without)}>
                {chip.label}<Icon name="close" size={14} />
              </button>
            ))}
            {chips.length > 0 && (
              <button className="m-clear" type="button" onClick={() => go(cleared(query))}>Clear all</button>
            )}
            {load.status === 'success' && all.length > 0 && (
              <span className="m-note m-total" role="status">
                {shown.length === all.length ? plural(all.length, 'model') : `${count.format(shown.length)} of ${plural(all.length, 'model')}`}
              </span>
            )}
          </div>
          {load.status === 'success' && counts.pending > 0 && shown.length > 0 && (
            <p className="m-note m-reading" role="status">
              <span className="m-spin" aria-hidden="true" />
              Reading {count.format(read)} of {plural(counts.readable, 'model')}… filters fill in as each file list is checked.
            </p>
          )}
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
