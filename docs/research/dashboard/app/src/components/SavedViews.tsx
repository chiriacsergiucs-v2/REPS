// WS-15: the saved-view selector and density control in the Workspace toolbar. Saved views and the synchronized
// density need the private planning backend; on the public route both stay unavailable and the Workspace read-only.
import { useId, useState } from 'react';
import { planningConfigured, useSavedViews } from '../planning.tsx';
import { densities, restoreView, type Density, type SavedView, type SuspendedField } from '../savedViews.ts';

type Label = (key: string) => string;
export type AppliedView = { name: string; suspended: SuspendedField[] };

export function SavedViews({
  params,
  density,
  label,
  apply,
  chooseDensity,
}: {
  params: URLSearchParams;
  density: Density;
  label: Label;
  apply: (view: SavedView) => void;
  chooseDensity: (density: Density) => void;
}) {
  const saved = useSavedViews();
  const [selectedId, setSelectedId] = useState('');
  const [name, setName] = useState('');
  const id = useId();
  const state = saved?.state;
  const ready = state?.phase === 'ready';
  const selected = ready ? state.views.find((view) => view.id === selectedId) : undefined;
  const blocked = selected ? restoreView(selected).suspended.length > 0 : false;
  const busy = Boolean(state?.busy);
  const status = !planningConfigured
    ? label('viewsUnavailable')
    : !saved || !state || state.phase === 'signed-out'
      ? label('viewsSignedOut')
      : state.issue
        ? label(`view_${state.issue}`)
        : busy
          ? label('viewsBusy')
          : state.phase === 'loading'
            ? label('viewsLoading')
            : state.confirmed === 'saved'
              ? label('viewSaved')
              : state.confirmed === 'deleted'
                ? label('viewDeleted')
                : state.confirmed === 'density'
                  ? label('densitySaved')
                  : state.phase === 'ready'
                    ? label('viewsReady')
                    : label('viewsUnavailable');

  return (
    <div className="saved-views" role="group" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{label('savedViews')}</h2>
      <p role="status">{status}</p>
      {state?.retry && saved && (
        <button className="pill" type="button" disabled={busy} onClick={() => void saved.store.runPending()}>
          {label('retryView')}
        </button>
      )}
      {ready && saved && (
        <>
          <label>
            {label('savedView')}
            <select value={selected ? selectedId : ''} onChange={(event) => setSelectedId(event.target.value)}>
              <option value="">{label('chooseView')}</option>
              {state.views.map((view) => (
                <option key={view.id} value={view.id}>
                  {view.name}
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button
              className="pill"
              type="button"
              disabled={!selected || busy}
              onClick={() => selected && apply(selected)}
            >
              {label('applyView')}
            </button>
            <button
              className="pill"
              type="button"
              disabled={!selected || busy || blocked}
              aria-describedby={blocked ? `${id}-blocked` : undefined}
              onClick={() => selected && void saved.store.update(selected, params, density)}
            >
              {label('updateView')}
            </button>
            <button
              className="pill"
              type="button"
              disabled={!selected || busy}
              onClick={() => selected && void saved.store.remove(selected)}
            >
              {label('deleteView')}
            </button>
          </div>
          {blocked && <p id={`${id}-blocked`}>{label('updateBlocked')}</p>}
          <form
            className="actions"
            onSubmit={(event) => {
              event.preventDefault();
              void saved.store.create(name, params, density).then((done) => {
                if (done) setName('');
              });
            }}
          >
            <label>
              {label('viewName')}
              <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} required />
            </label>
            <button className="pill" type="submit" disabled={busy || !name.trim()}>
              {label('saveView')}
            </button>
          </form>
        </>
      )}
      <fieldset className="workspace-options">
        <legend>{label('density')}</legend>
        {densities.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={`${id}-density`}
              value={option}
              checked={density === option}
              disabled={busy}
              onChange={() => chooseDensity(option)}
            />
            {label(option)}
          </label>
        ))}
      </fieldset>
      <p>{label(ready ? 'densitySynced' : 'densityLocal')}</p>
    </div>
  );
}

/** The fields a restored view could not apply, each with its saved values and the reason (WS-AC-15-03). */
export function SuspendedNotice({
  applied,
  label,
  dismiss,
}: {
  applied: AppliedView;
  label: Label;
  dismiss: () => void;
}) {
  if (!applied.suspended.length) return null;
  return (
    <div className="panel" role="alert">
      <p>
        {label('suspendedFields')} · {applied.name}
      </p>
      <ul>
        {applied.suspended.map(({ key, values, reason }) => (
          <li key={`${key}:${reason}`}>
            <code>{key}</code> = {values.join(', ')} · {label(reason)}
          </li>
        ))}
      </ul>
      <button className="pill" type="button" onClick={dismiss}>
        {label('dismiss')}
      </button>
    </div>
  );
}
