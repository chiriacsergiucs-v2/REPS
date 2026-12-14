import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp, useLocale, useT } from '../ctx.tsx';
import { loadSourceSnapshot } from '../data.ts';
import { isRouteHash, useRoute } from '../router.ts';
import { decodeSourceSnapshot, type SourceSnapshot } from '../sourceSnapshot.ts';
import { PlanningControls, PlanningItemEditor, usePlanning, useSavedViews } from '../planning.tsx';
import { SavedViews, SuspendedNotice, type AppliedView } from '../components/SavedViews.tsx';
import { BulkPlanning } from '../components/BulkPlanning.tsx';
import { DependencyGraph } from '../components/DependencyGraph.tsx';
import { ReadinessBoard } from '../components/ReadinessBoard.tsx';
import { graphIndex, hasEdges, neighbourhood } from '../dependencyGraph.ts';
import { visibleKeys } from '../bulkPlanning.ts';
import {
  columns,
  defaultDensity,
  layouts,
  restoreView,
  viewColumns,
  type Column,
  type Density,
  type Layout,
  type SavedView,
} from '../savedViews.ts';
import { planningEvidence } from '../planningRecords.ts';
import { progressCopy } from '../progressCopy.ts';
import { workspaceCopy } from '../workspaceCopy.ts';
import {
  dimensions,
  indexWorkspace,
  sortFields,
  unknown,
  workspaceGroups,
  workspaceOptions,
  workspaceSelection,
  type Dimension,
  type RepositoryReadiness,
  type ListRow,
  type WorkspaceEvidence,
} from '../workspaceList.ts';

type Label = (key: string) => string;

function workspaceLink(params: URLSearchParams) {
  return `#/workspace${params.size ? `?${params}` : ''}`;
}

const quickViews = [
  ['all', ''],
  ['decision', 'kind=decision'],
  ['task', 'kind=task'],
  ['early-decision', 'kind=early-decision'],
  ['proposal', 'kind=proposal'],
  ['risk', 'kind=risk'],
  ['selected', 'scope=selected'],
  // Owner decision 2026-12-13: outside scope is every scope class except selected.
  ['outside', 'scope=not+selected&scope=not+in+register&scope=nearest+selected&scope=mixed'],
  ['needsApproval', 'approval=required'],
  ['blocked', 'readiness=blocked'],
  ['highPriority', 'priority=critical&priority=high'],
  ['highImpact', 'impact=multiple&sort=impact%3Adesc'],
  ['recentlyUpdated', 'activity=recent&sort=updated%3Adesc'],
  ['unknownReadiness', 'readiness=unknown'],
] as const;

type RowSelection = { selected: ReadonlySet<string>; toggle: (key: string, on: boolean) => void };
type TaskGroups = { expanded: ReadonlySet<string>; toggle: (key: string, open: boolean) => void };

function WorkspaceRows({
  rows,
  open,
  label,
  shown = [],
  selection,
  groups,
}: {
  rows: ListRow[];
  open: (key: string) => void;
  label: Label;
  shown?: Column[];
  /** WS-16: owner-only row selection for bulk planning; absent on the public route. */
  selection?: RowSelection | undefined;
  /** Which task groups are expanded, so a bulk selection inside a collapsed one can be disclosed (WS-AC-16-02). */
  groups?: TaskGroups | undefined;
}) {
  const keys = new Set(rows.map(({ item }) => item.key));
  const children = new Map<string, ListRow[]>();
  for (const row of rows) {
    if (!row.parent || !keys.has(row.parent)) continue;
    const siblings = children.get(row.parent);
    if (siblings) siblings.push(row);
    else children.set(row.parent, [row]);
  }
  const button = ({ item, facets }: ListRow) => (
    <button type="button" className="workspace-record" onClick={() => open(item.key)}>
      <code>{item.sourceId}</code>
      <span>{item.title ?? label(item.kind)}</span>
      {shown.map((column) => (
        <span key={column} className="workspace-column">
          {label(column)}: {(facets[column].length ? facets[column] : [unknown]).map(label).join(', ')}
        </span>
      ))}
    </button>
  );
  const link = (row: ListRow) =>
    selection ? (
      <div className="bulk-row">
        <label className="bulk-select">
          <input
            type="checkbox"
            aria-label={`${label('selectRecord')} · ${row.item.sourceId}`}
            checked={selection.selected.has(row.item.key)}
            onChange={(event) => selection.toggle(row.item.key, event.target.checked)}
          />
        </label>
        {button(row)}
      </div>
    ) : (
      button(row)
    );
  return (
    <ul className="workspace-list">
      {rows
        .filter((row) => !row.parent || !keys.has(row.parent))
        .map((row) => {
          const tasks = children.get(row.item.key);
          return (
            <li key={row.item.key}>
              {link(row)}
              {tasks && (
                <details
                  open={groups ? groups.expanded.has(row.item.key) : undefined}
                  onToggle={(event) => groups?.toggle(row.item.key, event.currentTarget.open)}
                >
                  <summary>
                    {label('tasks')} ({tasks.length})
                  </summary>
                  <ul className="workspace-list">
                    {tasks.map((task) => (
                      <li key={task.item.key}>{link(task)}</li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
    </ul>
  );
}

function WorkspaceDetail({
  trail,
  revision,
  label,
  open,
  close,
  back,
  showGraph,
}: {
  trail: ListRow[];
  revision: string;
  label: Label;
  open: (key: string) => void;
  close: () => void;
  back: () => void;
  /** WS-17: centre the dependency graph on this record. */
  showGraph: (key: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const activeRow = trail.at(-1);
  const active = activeRow?.item;
  const activeKey = active?.key;
  useEffect(() => {
    if (!activeKey || !dialog.current) return;
    if (!dialog.current.open) dialog.current.showModal();
    title.current?.focus();
  }, [activeKey]);
  if (!active || !activeRow) return null;
  const { readiness, sort } = activeRow;
  const compatibleRoute = /^(?:PF|PT|PA|PO|ED|PRK|PM|CAT)-\d+$|^RAW-[A-Z]+-\d+$/.test(active.sourceId);
  return (
    <dialog
      ref={dialog}
      className="workspace-detail panel"
      aria-labelledby="workspace-record-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="actions">
        {trail.length > 1 && (
          <button className="pill" type="button" onClick={back}>
            {label('back')}
          </button>
        )}
        <button className="pill" type="button" onClick={close}>
          {label('close')}
        </button>
      </div>
      <h2 ref={title} tabIndex={-1} id="workspace-record-title">
        {active.sourceId} · {active.title ?? label(active.kind)}
      </h2>
      {compatibleRoute && (
        <p>
          <a href={`#/${active.sourceId}`}>{label('original')}</a>
        </p>
      )}
      <p>
        <button className="pill" type="button" onClick={() => showGraph(active.key)}>
          {label('showGraph')}
        </button>
      </p>
      <PlanningItemEditor key={active.key} itemKey={active.key} kind={active.kind} />
      <h3>{label('source')}</h3>
      <ul>
        {active.provenance.paths.map((path) => (
          <li key={path}>
            {/^(?:docs|goals)\/[\w./-]+$/.test(path) && !path.includes('..') ? (
              <a href={`https://github.com/chiriacsergiucs-v2/RitM/blob/${revision}/${path}`}>{path}</a>
            ) : (
              path
            )}
          </li>
        ))}
      </ul>
      {(active.kind === 'decision' || active.kind === 'early-decision') && (
        <>
          <h3>{label('impact')}</h3>
          <p>
            {label('linkedItems')} · {sort.impact ?? label('unknown')}
          </p>
        </>
      )}
      <h3>{label('readiness')}</h3>
      <p>{label(readiness.state)}</p>
      <ul>
        {readiness.reasons.map(({ label: reason, id, verified }, index) => (
          <li key={JSON.stringify([reason, id, index])}>
            {label(reason)}
            {id && ` · ${id}`} · {label(verified ? 'blocked' : 'unknown')}
          </li>
        ))}
      </ul>
      <h3>{label('relationships')}</h3>
      <ul>
        {active.relationships.map((edge) => (
          <li key={JSON.stringify([edge.kind, edge.sourceId, edge.sourcePath])}>
            {label(edge.kind)} ·{' '}
            {edge.targetKey ? (
              <button className="pill" type="button" onClick={() => open(edge.targetKey as string)}>
                {edge.sourceId}
              </button>
            ) : (
              `${edge.sourceId} · ${label('unresolved')}`
            )}
          </li>
        ))}
      </ul>
      <details>
        <summary>{label('fields')}</summary>
        <pre>{JSON.stringify(active.raw, null, 2)}</pre>
      </details>
    </dialog>
  );
}

const drawerState = { workspaceDrawer: true } as const;
const isDrawerState = (state: unknown) =>
  typeof state === 'object' && state !== null && (state as { workspaceDrawer?: unknown }).workspaceDrawer === true;

function WorkspaceContent({
  snapshot,
  evidence,
  repository,
}: {
  snapshot: SourceSnapshot;
  evidence?: WorkspaceEvidence;
  /** Public readiness evidence from repository files (G-136); used only for the same snapshot revision. */
  repository?: RepositoryReadiness;
}) {
  const { lang } = useApp();
  const locale = useLocale();
  const { params } = useRoute();
  const dictionary: Record<string, string> = workspaceCopy[lang];
  const label: Label = (key) => (Object.hasOwn(dictionary, key) ? (dictionary[key] ?? key) : key);
  const indexed = useMemo(() => indexWorkspace(snapshot, evidence, repository), [snapshot, evidence, repository]);
  const byKey = useMemo(() => new Map(indexed.map((row) => [row.item.key, row])), [indexed]);
  const selection = useMemo(() => workspaceSelection(indexed, params, locale), [indexed, params, locale]);
  const domains = useMemo(() => workspaceGroups(indexed, 'domain'), [indexed]);
  const milestones = indexed.filter(({ item }) => item.kind === 'milestone');
  const trail = params.getAll('item').flatMap((key) => byKey.get(key) ?? []);
  const opener = useRef<HTMLElement | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const scrollY = useRef(0);
  const hadDetail = useRef(false);
  // history.back is asynchronous: a second Close before the route changes would go back twice.
  const closing = useRef(false);

  useEffect(() => {
    closing.current = false;
    if (trail.length) hadDetail.current = true;
    else if (hadDetail.current) {
      hadDetail.current = false;
      const target = opener.current?.isConnected ? opener.current : resultHeading.current;
      target?.focus({ preventScroll: true });
      window.scrollTo(0, scrollY.current);
      opener.current = null;
    }
  }, [trail.length]);

  // `drawer` pushes the entry the drawer owns, so Close can return with history.back (G-120).
  function change(key: string, values: string[], mode: 'push' | 'replace' | 'drawer' = 'push') {
    const currentHash = isRouteHash(window.location.hash) ? window.location.hash : '';
    const next = new URLSearchParams(currentHash.startsWith('#/workspace') ? currentHash.split('?')[1] : params);
    next.delete(key);
    values.forEach((value) => next.append(key, value));
    if (mode === 'push') {
      window.location.assign(workspaceLink(next));
      return;
    }
    if (mode === 'drawer') window.history.pushState(drawerState, '', workspaceLink(next));
    // Keep the drawer's history state only while the entry still shows a record.
    else window.history.replaceState(next.has('item') ? window.history.state : null, '', workspaceLink(next));
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  function close() {
    if (closing.current) return;
    if (isDrawerState(window.history.state)) {
      closing.current = true;
      window.history.back();
    } else change('item', [], 'replace');
  }

  function open(key: string) {
    if (!trail.length) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      scrollY.current = window.scrollY;
    }
    const keys = trail.map((row) => row.item.key);
    if (keys.at(-1) !== key) change('item', [...keys, key], keys.length ? 'replace' : 'drawer');
  }

  const group = dimensions.find((dim) => dim === params.get('group'));
  const secondary = dimensions.find((dim) => dim === params.get('then') && dim !== group);
  const displayGroup = (key: string, dimension?: Dimension) =>
    key === unknown && (dimension === 'domain' || dimension === 'capability') ? label('unclassified') : label(key);
  const selectedSort = params.getAll('sort');
  const filters = dimensions.filter((dim) => dim !== 'kind');
  // WS-17: the list, the readiness board or the dependency graph of the same matching records.
  const layout: Layout = layouts.find((entry) => entry === params.get('layout')) ?? 'list';
  const graph = useMemo(() => graphIndex(snapshot.items), [snapshot]);
  const kindOf = useCallback((key: string) => graph.items.get(key)?.kind, [graph]);
  const focusGraph = useRef(false);
  const requested = params.get('focus');
  const graphCentre =
    layout !== 'graph'
      ? undefined
      : requested && graph.items.has(requested)
        ? { key: requested, fallback: false }
        : (() => {
            const first = selection.rows.find((row) => hasEdges(graph, row.item.key));
            return first ? { key: first.item.key, fallback: true } : undefined;
          })();
  const centred = graphCentre && neighbourhood(graph, graphCentre.key);
  // WS-15: density is the owner's synchronized preference; applying a saved view shows its density in this session,
  // and without the private backend a choice applies to this device only.
  const savedViews = useSavedViews();
  const [densityOverride, setDensityOverride] = useState<Density>();
  const [applied, setApplied] = useState<AppliedView>();
  const density = densityOverride ?? savedViews?.state.preferences?.density ?? defaultDensity;
  const shown = viewColumns(params);
  // WS-16: the owner's bulk selection survives filter changes, so records it holds may be hidden from the list.
  const planning = usePlanning();
  const bulkReady =
    planning?.state.phase === 'ready' &&
    planning.state.snapshot?.revision === snapshot.revision &&
    planning.source.revision === snapshot.revision;
  const [bulkSelected, setBulkSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const grouped = useMemo(
    () =>
      Array.from(workspaceGroups(selection.rows, group), ([name, rows]) => ({
        name,
        subgroups: Array.from(workspaceGroups(rows, secondary), ([subgroup, groupRows]) => ({ subgroup, groupRows })),
      })),
    [selection.rows, group, secondary],
  );
  const visible = useMemo(
    () =>
      visibleKeys(
        grouped.flatMap(({ subgroups }) => subgroups.map(({ groupRows }) => groupRows)),
        expanded,
      ),
    [grouped, expanded],
  );
  const rowSelection: RowSelection | undefined = bulkReady
    ? {
        selected: bulkSelected,
        toggle: (key, on) =>
          setBulkSelected((current) => {
            const next = new Set(current);
            if (on) next.add(key);
            else next.delete(key);
            return next;
          }),
      }
    : undefined;
  const taskGroups: TaskGroups = {
    expanded,
    toggle: (key, open) =>
      setExpanded((current) => {
        if (current.has(key) === open) return current;
        const next = new Set(current);
        if (open) next.add(key);
        else next.delete(key);
        return next;
      }),
  };

  function layoutLink(next: Layout) {
    const query = new URLSearchParams(params);
    query.delete('item');
    if (next === 'list') query.delete('layout');
    else query.set('layout', next);
    return workspaceLink(query);
  }

  function showGraph(key: string) {
    // The graph takes focus, so closing the drawer this way does not return focus to the list.
    hadDetail.current = false;
    opener.current = null;
    focusGraph.current = true;
    const currentHash = isRouteHash(window.location.hash) ? window.location.hash : '';
    const next = new URLSearchParams(currentHash.startsWith('#/workspace') ? currentHash.split('?')[1] : params);
    next.delete('item');
    next.set('layout', 'graph');
    next.set('focus', key);
    window.location.assign(workspaceLink(next));
  }

  function applyView(view: SavedView) {
    const restored = restoreView(view);
    setApplied({ name: view.name, suspended: restored.suspended });
    setDensityOverride(view.density);
    window.location.assign(workspaceLink(restored.params));
  }

  function chooseDensity(next: Density) {
    if (savedViews?.state.phase !== 'ready') {
      setDensityOverride(next);
      return;
    }
    // Shown once the server confirms it, never before.
    setDensityOverride(undefined);
    void savedViews.store.setDensity(next);
  }

  return (
    <>
      <p className="muted">
        {label('revision')} · <code>{snapshot.revision}</code>
      </p>
      <div className="workspace-layout" data-density={density}>
        <aside aria-label={label('domains')}>
          <details className="panel" open>
            <summary>{label('domains')}</summary>
            {Array.from(domains, ([key, rows]) => (
              <button
                className="workspace-record"
                type="button"
                key={key}
                aria-pressed={params.getAll('domain').includes(key)}
                onClick={() => change('domain', params.getAll('domain').includes(key) ? [] : [key])}
              >
                {displayGroup(key, 'domain')} ({rows.length})
              </button>
            ))}
          </details>
          <details className="panel">
            <summary>
              {label('milestones')} ({milestones.length})
            </summary>
            <WorkspaceRows rows={milestones} open={open} label={label} />
          </details>
        </aside>
        <section>
          <nav className="workspace-layouts actions" aria-label={label('layout')}>
            {layouts.map((entry) => (
              <a
                key={entry}
                className="pill"
                href={layoutLink(entry)}
                aria-current={layout === entry ? 'page' : undefined}
              >
                {label(`layout_${entry}`)}
              </a>
            ))}
          </nav>
          <div className="workspace-controls panel">
            <SavedViews
              params={params}
              density={density}
              label={label}
              apply={applyView}
              chooseDensity={chooseDensity}
            />
            <label>
              {label('search')}
              <input
                type="search"
                value={params.get('q') ?? ''}
                onChange={(event) => change('q', event.target.value ? [event.target.value] : [], 'replace')}
              />
            </label>
            <button
              type="button"
              className="pill"
              onClick={() => {
                window.location.assign('#/workspace');
              }}
            >
              {label('reset')}
            </button>
            <details>
              <summary>{label('quickViews')}</summary>
              <ul className="workspace-list">
                {quickViews.map(([name, query]) => (
                  <li key={name}>
                    <a className="workspace-record" href={workspaceLink(new URLSearchParams(query))}>
                      {label(name)}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
            <details open>
              <summary>{label('kind')}</summary>
              <Facet dimension="kind" rows={indexed} params={params} label={label} change={change} />
            </details>
            <details>
              <summary>
                {label('filters')} ({filters.filter((dim) => params.has(dim)).length})
              </summary>
              {filters.map((dim) => (
                <details key={dim}>
                  <summary>{label(dim)}</summary>
                  <Facet dimension={dim} rows={indexed} params={params} label={label} change={change} />
                </details>
              ))}
            </details>
            <details>
              <summary>{label('sort')}</summary>
              {[label('firstSort'), label('secondSort')].map((name, position) => (
                <label key={name}>
                  {name}
                  <select
                    value={selectedSort[position] ?? ''}
                    onChange={(event) => {
                      const order = [selectedSort[0] ?? '', selectedSort[1] ?? ''];
                      order[position] = event.target.value;
                      change('sort', order.filter(Boolean));
                    }}
                  >
                    <option value="">{label('defaultSort')}</option>
                    {sortFields.flatMap((field) =>
                      ['asc', 'desc'].map((direction) => (
                        <option key={`${field}:${direction}`} value={`${field}:${direction}`}>
                          {label(field)} · {label(direction === 'asc' ? 'ascending' : 'descending')}
                        </option>
                      )),
                    )}
                  </select>
                </label>
              ))}
            </details>
            <details>
              <summary>
                {label('columns')} ({shown.length})
              </summary>
              <div className="workspace-options">
                {columns.map((column) => (
                  <label key={column}>
                    <input
                      type="checkbox"
                      checked={shown.includes(column)}
                      onChange={(event) =>
                        change(
                          'col',
                          event.target.checked ? [...shown, column] : shown.filter((entry) => entry !== column),
                        )
                      }
                    />
                    {label(column)}
                  </label>
                ))}
              </div>
            </details>
            <details>
              <summary>{label('groups')}</summary>
              {(['group', 'then'] as const).map((key) => (
                <label key={key}>
                  {label(key === 'group' ? 'grouping' : 'secondGroup')}
                  <select
                    value={params.get(key) ?? ''}
                    onChange={(event) => change(key, event.target.value ? [event.target.value] : [])}
                  >
                    <option value="">{label('none')}</option>
                    {dimensions
                      .filter((dim) => key === 'group' || dim !== group)
                      .map((dim) => (
                        <option key={dim} value={dim}>
                          {label(dim)}
                        </option>
                      ))}
                  </select>
                </label>
              ))}
            </details>
            <div className="actions">
              {dimensions.flatMap((dim) =>
                Array.from(new Set(params.getAll(dim)), (value) => (
                  <button
                    key={`${dim}:${value}`}
                    className="pill"
                    type="button"
                    onClick={() =>
                      change(
                        dim,
                        params.getAll(dim).filter((entry) => entry !== value),
                      )
                    }
                  >
                    {label(dim)} · {label(value)}
                    {selection.suspended.includes(dim) ? ` · ${label('suspended')}` : ''} ×
                  </button>
                )),
              )}
            </div>
          </div>
          {applied && <SuspendedNotice applied={applied} label={label} dismiss={() => setApplied(undefined)} />}
          {layout === 'list' && (bulkReady || planning?.state.bulk) && (
            <BulkPlanning
              label={label}
              records={byKey}
              matching={selection.rows}
              visible={visible}
              selected={bulkSelected}
              select={setBulkSelected}
              expand={(parents) => setExpanded((current) => new Set([...current, ...parents]))}
            />
          )}
          <h2 tabIndex={-1} ref={resultHeading} aria-live="polite">
            {label('results')} {selection.rows.length} / {indexed.length}
          </h2>
          {selection.missingEvidence.length > 0 && (
            <ul aria-live="polite">
              {selection.missingEvidence.map(({ dimension, partial }) => (
                <li key={dimension}>
                  {label(dimension)} · {label(partial ? 'partialEvidence' : 'unavailableEvidence')}
                </li>
              ))}
            </ul>
          )}
          {selection.rows.length === 0 && (
            <p>{label(selection.missingEvidence.length ? 'noConfirmedMatches' : 'empty')}</p>
          )}
          {layout === 'board' && (
            <ReadinessBoard rows={selection.rows} kindOf={kindOf} label={label} open={open} showGraph={showGraph} />
          )}
          {layout === 'graph' &&
            (centred ? (
              <>
                {graphCentre.fallback && <p role="status">{label('graphFallback')}</p>}
                <DependencyGraph
                  graph={centred}
                  label={label}
                  open={open}
                  recentre={(key) => change('focus', [key])}
                  focusRequest={focusGraph}
                />
              </>
            ) : (
              selection.rows.length > 0 && <p>{label('graphEmpty')}</p>
            ))}
          {layout === 'list' &&
            grouped.map(({ name, subgroups }) => (
              <section key={name}>
                {name && (
                  <h3>
                    {displayGroup(name, group)} ({subgroups.reduce((count, entry) => count + entry.groupRows.length, 0)}
                    )
                  </h3>
                )}
                {subgroups.map(({ subgroup, groupRows }) => (
                  <section key={subgroup}>
                    {subgroup && (
                      <h4>
                        {displayGroup(subgroup, secondary)} ({groupRows.length})
                      </h4>
                    )}
                    <WorkspaceRows
                      rows={groupRows}
                      open={open}
                      label={label}
                      shown={shown}
                      selection={rowSelection}
                      groups={taskGroups}
                    />
                  </section>
                ))}
              </section>
            ))}
        </section>
      </div>
      <WorkspaceDetail
        trail={trail}
        revision={snapshot.revision}
        label={label}
        open={open}
        close={close}
        showGraph={showGraph}
        back={() =>
          change(
            'item',
            trail.slice(0, -1).map((row) => row.item.key),
            'replace',
          )
        }
      />
    </>
  );
}

function Facet({
  dimension,
  rows,
  params,
  label,
  change,
}: {
  dimension: Dimension;
  rows: ListRow[];
  params: URLSearchParams;
  label: Label;
  change: (key: string, values: string[]) => void;
}) {
  const selected = params.getAll(dimension);
  return (
    <div className="workspace-options">
      {workspaceOptions(rows, dimension).map((value) => (
        <label key={value}>
          <input
            type="checkbox"
            checked={selected.includes(value)}
            onChange={(event) =>
              change(dimension, event.target.checked ? [...selected, value] : selected.filter((item) => item !== value))
            }
          />
          {label(value)}
        </label>
      ))}
    </div>
  );
}

export function Workspace({ evidence }: { evidence?: WorkspaceEvidence } = {}) {
  const { data, lang } = useApp();
  const t = useT();
  const [state, setState] = useState<{ head: string; snapshot: SourceSnapshot | null }>();
  const head = data.plan.meta.head;
  const planning = usePlanning();
  const authorized = planning?.state.snapshot;
  const connectedEvidence = useMemo(
    (): WorkspaceEvidence | undefined => (authorized ? planningEvidence(authorized) : undefined),
    [authorized],
  );
  const activeEvidence = evidence ?? connectedEvidence;
  useEffect(() => {
    let current = true;
    loadSourceSnapshot()
      .then((source) => decodeSourceSnapshot(source, head))
      .then(
        (snapshot) => {
          if (current) setState({ head, snapshot });
        },
        () => {
          if (current) setState({ head, snapshot: null });
        },
      );
    return () => {
      current = false;
    };
  }, [head]);
  const snapshot = state?.head === head ? state.snapshot : undefined;
  return (
    <>
      <h1>{t('navWorkspace')}</h1>
      <PlanningControls />
      <a className="workspace-record" href="#/workspace/progress">
        {progressCopy[lang].link}
      </a>
      {data.plan.deliveryEvidence?.map(({ id, title }) => (
        <a className="workspace-record" key={id} href={`#/workspace/delivery/${id}`}>
          <code>{id}</code> {title}
        </a>
      ))}
      {snapshot === undefined && <p role="status">{workspaceCopy[lang].loading}</p>}
      {snapshot === null && <p role="alert">{workspaceCopy[lang].error}</p>}
      {snapshot && (
        <WorkspaceContent
          key={snapshot.revision}
          snapshot={snapshot}
          {...(activeEvidence ? { evidence: activeEvidence } : {})}
          {...(data.plan.readiness ? { repository: data.plan.readiness } : {})}
        />
      )}
    </>
  );
}
