import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { readStored, useApp } from './ctx.tsx';
import { loadSourceSnapshot } from './data.ts';
import { decodeSourceSnapshot, type SourceSnapshot } from './sourceSnapshot.ts';
import {
  connectPlanningClient,
  outcomes,
  planningGateway,
  priorities,
  type Outcome,
  type PlanningPatch,
  type Priority,
} from './planningGateway.ts';
import { PlanningStore } from './planningStore.ts';
import { SavedViewStore, type SavedViewState } from './savedViewStore.ts';
import { savedViewGateway } from './savedViews.ts';
import { planningCopy } from './planningCopy.ts';
import {
  buildPlanningExport,
  exportCandidates,
  exportFailure,
  exportFileName,
  serializePlanningExport,
} from './planningRecords.ts';

const url = typeof import.meta.env.VITE_WORKSPACE_API_URL === 'string' ? import.meta.env.VITE_WORKSPACE_API_URL : '';
const publicKey =
  typeof import.meta.env.VITE_WORKSPACE_PUBLISHABLE_KEY === 'string'
    ? import.meta.env.VITE_WORKSPACE_PUBLISHABLE_KEY
    : '';

type WorkspaceClient = Awaited<ReturnType<typeof connectPlanningClient>>;
type Connection = { client: WorkspaceClient; store: PlanningStore; views: SavedViewStore; source: SourceSnapshot };
const PlanningContext = createContext<Connection | null>(null);
const empty: ReturnType<PlanningStore['getSnapshot']> = { phase: 'signed-out' };
const noSubscribe = () => () => undefined;
const noSnapshot = () => empty;

export const planningConfigured = Boolean(url && publicKey);

const noViews: SavedViewState = { phase: 'signed-out', views: [] };
const noViewSnapshot = () => noViews;

/** WS-15: the owner's saved views and preferences, or null on the public route (no backend). */
export function useSavedViews() {
  const connection = useContext(PlanningContext);
  const state = useSyncExternalStore(
    connection?.views.subscribe ?? noSubscribe,
    connection?.views.getSnapshot ?? noViewSnapshot,
  );
  return connection ? { store: connection.views, state } : null;
}

export function usePlanning() {
  const connection = useContext(PlanningContext);
  const state = useSyncExternalStore(
    connection?.store.subscribe ?? noSubscribe,
    connection?.store.getSnapshot ?? noSnapshot,
  );
  return connection ? { ...connection, state } : null;
}

export function PlanningProvider({ head, children }: { head: string; children: ReactNode }) {
  const [connected, setConnected] = useState<{ head: string; connection: Connection }>();
  useEffect(() => {
    if (!planningConfigured) return;
    let active = true;
    let dispose: (() => void) | undefined;
    async function connect() {
      const source = decodeSourceSnapshot(await loadSourceSnapshot(), head);
      if (!active) return;
      const client = await connectPlanningClient(url, publicKey);
      if (!active) return;
      const store = new PlanningStore(planningGateway(client));
      const views = new SavedViewStore(savedViewGateway(client));
      const keys = source.items.map(({ key }) => key);
      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        store.setScope(session ? { subject: session.user.id, revision: source.revision, keys } : undefined);
        views.setScope(session?.user.id);
      });
      const refresh = () => {
        void store.refresh();
        void views.refresh();
      };
      window.addEventListener('focus', refresh);
      window.addEventListener('offline', refresh);
      dispose = () => {
        window.removeEventListener('focus', refresh);
        window.removeEventListener('offline', refresh);
        subscription.unsubscribe();
        store.setScope();
        views.setScope();
        void client.auth.stopAutoRefresh();
      };
      setConnected({ head, connection: { client, store, views, source } });
    }
    void connect().catch(() => undefined);
    return () => {
      active = false;
      dispose?.();
    };
  }, [head]);
  return (
    <PlanningContext.Provider value={connected?.head === head ? connected.connection : null}>
      {children}
    </PlanningContext.Provider>
  );
}

export function PlanningControls() {
  const { lang } = useApp();
  const labels = planningCopy[lang];
  const planning = usePlanning();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [authFailed, setAuthFailed] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  if (!planningConfigured) return null;
  if (!planning) return <p role="status">{labels.notConnected}</p>;
  const { client, state, store } = planning;

  if (state.phase === 'signed-out') {
    return (
      <section className="panel" aria-label={labels.title}>
        <h2>{labels.title}</h2>
        <form
          className="story"
          onSubmit={(event) => {
            event.preventDefault();
            setAuthFailed(false);
            setAuthBusy(true);
            const target = sentTo || email.trim();
            const action = sentTo
              ? client.auth.verifyOtp({ email: target, token: code.trim(), type: 'email' })
              : client.auth.signInWithOtp({ email: target, options: { shouldCreateUser: false } });
            void action
              .then(
                ({ error }) => {
                  if (error) setAuthFailed(true);
                  else if (!sentTo) setSentTo(target);
                },
                () => setAuthFailed(true),
              )
              .finally(() => setAuthBusy(false));
          }}
        >
          {sentTo ? (
            <label>
              {labels.code}
              <input
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                required
              />
            </label>
          ) : (
            <label>
              {labels.email}
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
          )}
          <div className="actions">
            <button type="submit" className="pill" disabled={authBusy}>
              {sentTo ? labels.signIn : labels.sendCode}
            </button>
            {sentTo && (
              <button
                type="button"
                className="pill"
                disabled={authBusy}
                onClick={() => {
                  setSentTo('');
                  setCode('');
                  setAuthFailed(false);
                }}
              >
                {labels.changeEmail}
              </button>
            )}
          </div>
          {authFailed && <p role="status">{labels.authFailed}</p>}
        </form>
      </section>
    );
  }

  return (
    <section className="panel" aria-label={labels.title}>
      <h2>{labels.title}</h2>
      <p role="status">{state.issue ? labels[state.issue] : labels[state.busy ? 'busy' : state.phase]}</p>
      <div className="actions">
        {state.retry && (
          <button className="pill" type="button" disabled={state.busy} onClick={() => void store.runPending()}>
            {labels.retry}
          </button>
        )}
        <button className="pill" type="button" disabled={state.busy} onClick={() => void store.refresh()}>
          {labels.refresh}
        </button>
        <button
          className="pill"
          type="button"
          onClick={() => {
            store.setScope();
            setCode('');
            setSentTo('');
            void client.auth.signOut({ scope: 'local' });
          }}
        >
          {labels.signOut}
        </button>
      </div>
      {state.phase === 'ready' && <PlanningExport />}
      {state.phase === 'ready' && <LegacyImport />}
    </section>
  );
}

/** Saves a file the browser built; no request (WS-13 export, WS-16 selected export). */
export function download(name: string, text: string) {
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}

/**
 * WS-13: download a revision-pinned file of the confirmed records the owner selected (all by default, WS-C-13 "selected
 * keys"); no request and no repository write.
 */
function PlanningExport() {
  const { lang } = useApp();
  const labels = planningCopy[lang];
  const planning = usePlanning();
  const reasonId = useId();
  // Deselected keys, so a record confirmed later starts selected.
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(() => new Set());
  const [result, setResult] = useState<
    { count: number; sha: string; revision: number } | ReturnType<typeof exportFailure>
  >();
  const snapshot = planning?.state.snapshot;
  if (!planning || !snapshot) return null;
  const { source, state } = planning;
  const candidates = exportCandidates(source, snapshot);
  const selected = candidates.filter((key) => !excluded.has(key));
  const titles = new Map(source.items.map((item) => [item.key, item]));
  const blocked = Boolean(state.busy || state.retry);
  const reason = !candidates.length ? labels.exportNoRecords : !selected.length ? labels.exportNoneSelected : '';
  function toggle(key: string, on: boolean) {
    const next = new Set(excluded);
    if (on) next.delete(key);
    else next.add(key);
    setExcluded(next);
  }
  return (
    <div className="story planning-export">
      <p>{labels.exportScope}</p>
      {candidates.length > 0 && (
        <fieldset>
          <legend>
            {labels.exportSelect} · {selected.length} / {candidates.length}
          </legend>
          <div className="actions">
            <button type="button" className="pill" onClick={() => setExcluded(new Set())}>
              {labels.selectAll}
            </button>
            <button type="button" className="pill" onClick={() => setExcluded(new Set(candidates))}>
              {labels.selectNone}
            </button>
          </div>
          <ul className="export-records">
            {candidates.map((key) => {
              const item = titles.get(key);
              return (
                <li key={key}>
                  <label>
                    <input
                      type="checkbox"
                      checked={!excluded.has(key)}
                      onChange={(event) => toggle(key, event.target.checked)}
                    />
                    <code translate="no">{item?.sourceId ?? key}</code>
                    {item?.title && item.title !== item.sourceId ? <span>{item.title}</span> : null}
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}
      <div className="actions">
        <button
          type="button"
          className="pill"
          disabled={blocked || !selected.length}
          aria-describedby={reason ? reasonId : undefined}
          onClick={() => {
            try {
              const value = buildPlanningExport(source, snapshot, selected);
              download(exportFileName(value), serializePlanningExport(value));
              setResult({ count: value.records.length, sha: value.sourceSha, revision: value.planningRevision });
            } catch (error) {
              setResult(exportFailure(error));
            }
          }}
        >
          {labels.exportConfirmed}
        </button>
      </div>
      {reason && <p id={reasonId}>{reason}</p>}
      {typeof result === 'string' && <p role="status">{labels[result]}</p>}
      {result && typeof result !== 'string' && (
        <p role="status">
          {labels.exported} {result.count} · <code>{result.sha}</code> · {labels.planningRevision} {result.revision}
        </p>
      )}
    </div>
  );
}

function LegacyImport() {
  const { lang } = useApp();
  const labels = planningCopy[lang];
  const planning = usePlanning();
  const [unreadable, setUnreadable] = useState(false);
  if (!planning?.state.snapshot) return null;
  const { store, state } = planning;
  return (
    <details>
      <summary>{labels.legacy}</summary>
      <label>
        {labels.file}
        <input
          type="file"
          accept=".json,application/json"
          disabled={state.busy || state.retry}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            setUnreadable(false);
            if (file) void store.previewFile(file);
          }}
        />
      </label>
      <button
        type="button"
        className="pill"
        disabled={state.busy || state.retry}
        onClick={() => {
          const original = readStored('ritm-plan-decisions');
          setUnreadable(!original);
          if (original) void store.preview(original);
        }}
      >
        {labels.localPreview}
      </button>
      {unreadable && <p role="status">{labels.invalid_request}</p>}
      {state.preview && (
        <>
          <ul>
            {state.preview.records.map((row, index) => (
              <li key={JSON.stringify([row.legacyKey, index])}>
                <code>{row.legacyKey}</code> ·{' '}
                {row.reason
                  ? (labels.reasons[row.reason as keyof typeof labels.reasons] ?? labels.invalid_request)
                  : row.key}
                {row.outcome && (
                  <p>
                    {labels.outcome} · {row.outcome}
                  </p>
                )}
                {row.rationale && (
                  <p>
                    {labels.rationale} · {row.rationale}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="pill"
            disabled={state.busy || state.retry}
            onClick={() => void store.confirmImport()}
          >
            {labels.confirm}
          </button>
        </>
      )}
      {state.imported && (
        <p role="status">
          {labels.imported} {state.imported.imported} · {labels.quarantined} {state.imported.quarantined}
        </p>
      )}
    </details>
  );
}

export function PlanningItemEditor({ itemKey, kind }: { itemKey: string; kind: string }) {
  const { lang } = useApp();
  const labels = planningCopy[lang];
  const planning = usePlanning();
  if (!planning) return null;
  if (!planning.state.snapshot) {
    return planning.state.issue ? (
      <div>
        <p role="status">{labels[planning.state.issue]}</p>
        {planning.state.retry && (
          <button
            type="button"
            className="pill"
            disabled={planning.state.busy}
            onClick={() => void planning.store.runPending()}
          >
            {labels.retry}
          </button>
        )}
      </div>
    ) : null;
  }
  if (planning.state.archived?.has(itemKey)) return <p>{labels.archived}</p>;
  if (planning.state.snapshot.reconciliationKeys.has(itemKey)) {
    return (
      <div>
        <p>{labels.stale_source}</p>
        <button
          type="button"
          className="pill"
          disabled={planning.state.busy || planning.state.retry}
          onClick={() => void planning.store.reconcile(itemKey)}
        >
          {labels.reconcile}
        </button>
      </div>
    );
  }
  return <PlanningItemForm itemKey={itemKey} kind={kind} planning={planning} />;
}

function formatTime(lang: 'ro' | 'en', value: number) {
  return new Intl.DateTimeFormat(lang === 'ro' ? 'ro-RO' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(value);
}

function PlanningItemForm({
  itemKey,
  kind,
  planning,
}: {
  itemKey: string;
  kind: string;
  planning: NonNullable<ReturnType<typeof usePlanning>>;
}) {
  const { lang } = useApp();
  const labels = planningCopy[lang];
  const row = planning.state.snapshot?.items.get(itemKey);
  const base = row?.revision ?? 0;
  const initial = {
    priority: row?.priority ?? '',
    outcome: row?.outcome ?? '',
    rationale: row?.rationale ?? '',
    note: row?.note ?? '',
  };
  type Values = typeof initial;
  type Field = keyof Values;
  const [draft, setDraft] = useState<{ values: Partial<Record<Field, string>>; base: number }>();
  const form = { ...initial, ...draft?.values };
  const stale = draft !== undefined && draft.base !== base;
  const blocked = Boolean(planning.state.busy || planning.state.retry);
  // Saving disables the focused Save button; move focus to the confirmed state so it is not lost to the page.
  const confirmedState = useRef<HTMLDivElement>(null);
  function set(key: Field, value: string) {
    setDraft({ values: { ...draft?.values, [key]: value }, base: draft?.base ?? base });
  }
  return (
    <form
      className="story planning-form"
      aria-label={labels.title}
      onSubmit={(event) => {
        event.preventDefault();
        if (blocked || stale || !draft) return;
        const { priority, outcome, rationale, note } = draft.values;
        const patch: PlanningPatch = {
          ...(priority === undefined ? {} : { priority: (priority || null) as Priority | null }),
          ...(outcome === undefined ? {} : { outcome: (outcome || null) as Outcome | null }),
          ...(rationale === undefined ? {} : { rationale: rationale || null }),
          ...(note === undefined ? {} : { note: note || null }),
        };
        void planning.store.save(itemKey, patch, draft.base).then((saved) => {
          if (!saved) return;
          setDraft((current) => (current === draft ? undefined : current));
          confirmedState.current?.focus();
        });
      }}
    >
      <label>
        {labels.priority}
        <select value={form.priority} onChange={(event) => set('priority', event.target.value)}>
          <option value="">{labels.none}</option>
          {priorities.map((value) => (
            <option key={value} value={value}>
              {labels[value]}
            </option>
          ))}
        </select>
      </label>
      {kind === 'decision' && (
        <>
          <label>
            {labels.outcome}
            <select value={form.outcome} onChange={(event) => set('outcome', event.target.value)}>
              <option value="">{labels.none}</option>
              {outcomes.map((value) => (
                <option key={value} value={value}>
                  {labels[value]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {labels.rationale}
            <textarea
              maxLength={4000}
              value={form.rationale}
              onChange={(event) => set('rationale', event.target.value)}
            />
          </label>
        </>
      )}
      <label>
        {labels.note}
        <textarea maxLength={4000} value={form.note} onChange={(event) => set('note', event.target.value)} />
      </label>
      <div role="group" aria-label={labels.confirmedState} tabIndex={-1} ref={confirmedState}>
        <p>
          {row ? (
            <>
              {labels.confirmedRevision} {row.revision} ·{' '}
              <time dateTime={new Date(row.updatedAt).toISOString()}>{formatTime(lang, row.updatedAt)}</time>
            </>
          ) : (
            labels.noConfirmed
          )}
        </p>
        {row && kind === 'decision' && (
          <p>
            {labels.confirmedOutcome} · {row.outcome ? labels[row.outcome] : labels.none}
          </p>
        )}
        {row && (
          <p>
            {labels.priority} · {row.priority ? labels[row.priority] : labels.none}
          </p>
        )}
        <p>
          {labels.governance} · {row ? labels.ownerConfirmed : labels.draft}
        </p>
        {kind === 'decision' && <p>{labels.noAuthorization}</p>}
        {draft && <p>{labels.unsavedDraft}</p>}
      </div>
      <p role="status">
        {planning.state.issue ? labels[planning.state.issue] : labels[planning.state.busy ? 'busy' : 'ready']}
      </p>
      {stale && draft && (
        <div>
          <p>{labels.latest}</p>
          <ul>
            {Object.keys(draft.values).map((field) => (
              <li key={field}>
                {labels[field as Field]} · {initial[field as Field] || labels.none}
              </li>
            ))}
          </ul>
          <button type="button" className="pill" disabled={blocked} onClick={() => setDraft({ ...draft, base })}>
            {labels.rebaseDraft}
          </button>
        </div>
      )}
      <button type="button" className="pill" disabled={blocked || !draft} onClick={() => setDraft(undefined)}>
        {labels.resetDraft}
      </button>
      <button type="submit" className="pill" disabled={blocked || stale || !draft}>
        {labels.save}
      </button>
    </form>
  );
}
