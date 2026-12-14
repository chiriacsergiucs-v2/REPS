// WS-16: bulk planning in the Workspace list, for the signed-in owner on the private route only. The owner selects
// records, sees any selected record the list does not show (hidden by filters or inside a collapsed task group) before
// applying, sets or clears business priority only, reads a result per record and can export the selected confirmed
// records through the WS-13 export. Every command goes through the shared planning store and its gateway.
import { useEffect, useId, useRef, useState } from 'react';
import { useApp } from '../ctx.tsx';
import {
  bulkEligibility,
  bulkExportKeys,
  bulkPriorities,
  bulkSummary,
  hiddenSelection,
  type BulkPriority,
} from '../bulkPlanning.ts';
import { download, usePlanning } from '../planning.tsx';
import { planningCopy } from '../planningCopy.ts';
import { buildPlanningExport, exportFailure, exportFileName, serializePlanningExport } from '../planningRecords.ts';
import type { ListRow } from '../workspaceList.ts';

type Label = (key: string) => string;

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
}

export function BulkPlanning({
  label,
  records,
  matching,
  visible,
  selected,
  select,
  expand,
}: {
  label: Label;
  records: ReadonlyMap<string, ListRow>;
  matching: readonly ListRow[];
  visible: ReadonlySet<string>;
  selected: ReadonlySet<string>;
  select: (next: ReadonlySet<string>) => void;
  expand: (parents: readonly string[]) => void;
}) {
  const { lang } = useApp();
  const planningLabels = planningCopy[lang];
  const planning = usePlanning();
  const id = useId();
  const [value, setValue] = useState<BulkPriority | ''>('');
  const [confirming, setConfirming] = useState<BulkPriority>();
  const [exported, setExported] = useState<
    { count: number; sha: string; revision: number } | ReturnType<typeof exportFailure>
  >();
  const confirmTitle = useRef<HTMLHeadingElement>(null);
  const resultsTitle = useRef<HTMLHeadingElement>(null);
  const panelTitle = useRef<HTMLHeadingElement>(null);
  // Applying removes the focused confirm button; focus moves to the results once the run ends.
  const focusResults = useRef(false);
  const bulk = planning?.state.bulk;

  useEffect(() => {
    if (confirming) confirmTitle.current?.focus();
  }, [confirming]);
  useEffect(() => {
    if (!focusResults.current || !bulk || bulk.progress) return;
    focusResults.current = false;
    (resultsTitle.current ?? panelTitle.current)?.focus();
  }, [bulk]);

  if (!planning) return null;
  const { state, store, source } = planning;
  const snapshot = state.snapshot;
  const ready = state.phase === 'ready' && snapshot !== undefined;
  // A single-record save awaiting retry blocks bulk changes until it is settled (the store refuses them meanwhile).
  const busy = Boolean(state.busy || state.retry);
  const name = (key: string) => records.get(key)?.item.sourceId ?? key;
  const hidden = hiddenSelection(selected, matching, visible);
  const hiddenCount = hidden.filtered.length + hidden.collapsed.length;
  const plan = snapshot
    ? bulkEligibility(
        selected,
        source.items.map(({ key }) => key),
        snapshot,
        source.revision,
        state.archived,
      )
    : { eligible: [], skipped: [] };
  const hiddenEligible = plan.eligible.filter((key) => !visible.has(key)).length;
  const exportKeys = snapshot ? bulkExportKeys(selected, source, snapshot) : [];
  const exportReason =
    selected.size > 0 && exportKeys.length === 0
      ? label('exportSelectedNone')
      : selected.size > exportKeys.length
        ? fill(label('exportSelectedPartial'), { count: selected.size - exportKeys.length })
        : '';
  const summary = bulk ? bulkSummary(bulk.results) : undefined;
  const status = !bulk
    ? ''
    : bulk.progress
      ? fill(label('bulkRunning'), bulk.progress)
      : bulk.refused === 'offline'
        ? label('bulkOffline')
        : bulk.results.length === 0
          ? label('bulkNothing')
          : fill(label('bulkSummary'), summary ?? {});
  const priorityLabel = (entry: BulkPriority) => (entry === 'unassigned' ? label('clearPriority') : label(entry));

  return (
    <section className="bulk-planning panel" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} ref={panelTitle} tabIndex={-1}>
        {label('bulkTitle')}
      </h2>
      <p>{label('bulkScope')}</p>
      <p>
        {label('bulkSelected')} · {selected.size}
      </p>
      {ready && (
        <div className="actions">
          <button
            type="button"
            className="pill"
            disabled={busy || matching.length === 0}
            onClick={() => select(new Set(matching.map(({ item }) => item.key)))}
          >
            {label('selectMatching')} ({matching.length})
          </button>
          <button
            type="button"
            className="pill"
            disabled={busy || selected.size === 0}
            onClick={() => select(new Set())}
          >
            {label('clearSelection')}
          </button>
        </div>
      )}
      {ready && hiddenCount > 0 && (
        <div className="bulk-hidden" role="group" aria-label={`${label('hiddenSelected')} · ${hiddenCount}`}>
          <p>
            <strong>
              {label('hiddenSelected')} · {hiddenCount}
            </strong>
          </p>
          {hidden.filtered.length > 0 && (
            <p>
              {label('hiddenFiltered')} · {hidden.filtered.length}
            </p>
          )}
          {hidden.collapsed.length > 0 && (
            <p>
              {label('hiddenCollapsed')} · {hidden.collapsed.length}
            </p>
          )}
          <details>
            <summary>{label('showHidden')}</summary>
            <ul>
              {[...hidden.filtered, ...hidden.collapsed].map((key) => (
                <li key={key}>
                  <code translate="no">{name(key)}</code>
                  {records.get(key)?.item.title ? ` · ${records.get(key)?.item.title}` : ''}
                </li>
              ))}
            </ul>
          </details>
          <div className="actions">
            {hidden.collapsedParents.length > 0 && (
              <button type="button" className="pill" onClick={() => expand(hidden.collapsedParents)}>
                {label('expandHidden')}
              </button>
            )}
            <button
              type="button"
              className="pill"
              disabled={busy}
              onClick={() => select(new Set([...selected].filter((key) => visible.has(key))))}
            >
              {label('removeHidden')}
            </button>
          </div>
        </div>
      )}
      {ready && plan.skipped.length > 0 && (
        <div>
          <p id={`${id}-skipped`}>{label('bulkSkipped')}</p>
          <ul aria-labelledby={`${id}-skipped`}>
            {plan.skipped.map(({ key, reason }) => (
              <li key={key}>
                <code translate="no">{name(key)}</code> · {label(`skip_${reason}`)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {ready && (
        <div className="bulk-apply">
          <label>
            {label('bulkPriority')}
            <select
              value={value}
              disabled={busy}
              onChange={(event) => {
                setValue(bulkPriorities.find((entry) => entry === event.target.value) ?? '');
                setConfirming(undefined);
              }}
            >
              <option value="">{label('choosePriority')}</option>
              {bulkPriorities.map((entry) => (
                <option key={entry} value={entry}>
                  {priorityLabel(entry)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="pill"
            disabled={busy || !value || plan.eligible.length === 0}
            onClick={() => {
              if (value) setConfirming(value);
            }}
          >
            {label('reviewBulk')}
          </button>
        </div>
      )}
      {ready && confirming && (
        <div className="bulk-confirm" role="group" aria-labelledby={`${id}-confirm`}>
          <h3 id={`${id}-confirm`} ref={confirmTitle} tabIndex={-1}>
            {label('bulkConfirm')}
          </h3>
          <p>{fill(label('bulkConfirmText'), { value: priorityLabel(confirming), count: plan.eligible.length })}</p>
          {hiddenEligible > 0 && <p>{fill(label('bulkConfirmHidden'), { count: hiddenEligible })}</p>}
          {plan.skipped.length > 0 && <p>{fill(label('bulkConfirmSkipped'), { count: plan.skipped.length })}</p>}
          <div className="actions">
            <button
              type="button"
              className="pill"
              disabled={busy || plan.eligible.length === 0}
              onClick={() => {
                const chosen = confirming;
                setConfirming(undefined);
                const before = store.getSnapshot().bulk;
                focusResults.current = true;
                void store.bulkPriority(plan.eligible, chosen);
                // A refused call changes nothing: leave no pending focus for a later, unrelated update.
                if (store.getSnapshot().bulk === before) focusResults.current = false;
              }}
            >
              {label('confirmBulk')}
            </button>
            <button type="button" className="pill" onClick={() => setConfirming(undefined)}>
              {label('cancelBulk')}
            </button>
          </div>
        </div>
      )}
      <p role="status">{status}</p>
      {bulk && bulk.results.length > 0 && (
        <div className="bulk-results">
          <h3 id={`${id}-results`} ref={resultsTitle} tabIndex={-1}>
            {label('bulkResults')}
          </h3>
          <ul aria-labelledby={`${id}-results`}>
            {bulk.results.map((result) => (
              <li key={result.key}>
                <code translate="no">{name(result.key)}</code> · {label(`result_${result.status}`)}
                {result.status === 'conflict'
                  ? result.latest === undefined
                    ? ` · ${label('latestUnknown')}`
                    : ` · ${label('latestValue')} · ${label(result.latest ?? 'unassigned')}`
                  : result.status !== 'confirmed' && result.issue
                    ? ` · ${planningLabels[result.issue]}`
                    : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      {bulk && !bulk.progress && (
        <div className="actions">
          {bulk.results.some((result) => result.status === 'unconfirmed') && (
            <button
              type="button"
              className="pill"
              disabled={busy}
              onClick={() => {
                const before = store.getSnapshot().bulk;
                focusResults.current = true;
                void store.retryBulk();
                // A refused call changes nothing: leave no pending focus for a later, unrelated update.
                if (store.getSnapshot().bulk === before) focusResults.current = false;
              }}
            >
              {label('retryBulk')}
            </button>
          )}
          <button type="button" className="pill" disabled={busy} onClick={() => store.clearBulk()}>
            {label('dismissResults')}
          </button>
        </div>
      )}
      {ready && (
        <div className="actions">
          <button
            type="button"
            className="pill"
            disabled={busy || exportKeys.length === 0}
            aria-describedby={exportReason ? `${id}-export` : undefined}
            onClick={() => {
              try {
                const file = buildPlanningExport(source, snapshot, exportKeys);
                download(exportFileName(file), serializePlanningExport(file));
                setExported({ count: file.records.length, sha: file.sourceSha, revision: file.planningRevision });
              } catch (error) {
                setExported(exportFailure(error));
              }
            }}
          >
            {label('exportSelected')} ({exportKeys.length})
          </button>
        </div>
      )}
      {ready && exportReason && <p id={`${id}-export`}>{exportReason}</p>}
      {typeof exported === 'string' && <p role="status">{planningLabels[exported]}</p>}
      {exported && typeof exported !== 'string' && (
        <p role="status">
          {`${planningLabels.exported} ${exported.count} · ${exported.sha} · ${planningLabels.planningRevision} ${exported.revision}`}
        </p>
      )}
    </section>
  );
}
