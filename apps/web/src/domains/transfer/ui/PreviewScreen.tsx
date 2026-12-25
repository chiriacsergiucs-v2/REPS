// SCR-053 Import 4/5 — preview (F-023 steps 5-6; BR-019, BR-038..BR-041, SM-5 rows 6-12 and 20; screens.md). Each row
// shows its original cells, its interpretation and one status (C-TR-05). The duplicate check (C-TR-04) is a read that
// stores nothing. "Importă" sends one command (C-TR-06) with an operation id kept across retries; while it is sending
// or unconfirmed, "Anulează importul" and "Înapoi" are not rendered and "Încearcă din nou" is the only action (RV3-006,
// UIAC-SCR053-04). A definitive refusal returns to the preview with nothing stored (SM-5 row 20). From `--bp-sm`
// (600 px) the rows are a table with headers; below it each row is a list item card with the same labels, so the page
// never scrolls sideways (screens.md SCR-053 Accessibility and Responsive; G-076).
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react';
import { newOperationId } from '@reps/backend';
import { parseReps } from '@reps/domain-strength/model';
import { formatCivilDate, formatDecimal, formatQuantity, t, type MessageKey } from '@reps/i18n';
import { parseDecimalRo } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { parseCivilDate } from '@reps/shared/time';
import {
  Button,
  ChoiceGroup,
  Dialog,
  LoadingState,
  StatusTag,
  TextField,
  useFocusRefusal,
} from '../../../ui-kit/index.ts';
import {
  buildImportPayload,
  buildImportPreview,
  countStatuses,
  ROW_STATUSES,
  type ImportCandidates,
  type LoadUnit,
  type PreviewRow,
  type RowFix,
  type RowStatus,
} from '@reps/domain-transfer/model';
import { RawRowsTable } from './FileScreen.tsx';
import { pluralText, WizardActions, WizardPage, type TransferContext } from './shared.tsx';
import { mappingOf, rowsOf, stepReady, updateWizard, wizardState } from '@reps/domain-transfer';
import { useWizard } from './wizard-hooks.ts';
import './transfer.css';

const STATUS_TEXT: Record<RowStatus, MessageKey> = {
  ready: 'import.status.ready',
  needs_confirmation: 'import.status.confirm',
  duplicate: 'import.status.duplicate',
  possible_duplicate: 'import.status.possible',
  unresolved_exercise: 'import.status.unresolved',
};
const STATUS_TONE = {
  ready: 'ok',
  needs_confirmation: 'warn',
  duplicate: 'neutral',
  possible_duplicate: 'warn',
  unresolved_exercise: 'neutral',
} as const;

/** `--bp-sm` (the Reps design-system artifact): CSS custom properties cannot appear in a media query, so the value is repeated. */
const BP_SM = '(min-width: 600px)';

/** The focused element when the width last crossed `--bp-sm`, read once after the layouts swap (WCAG 2.4.3). */
let focusBeforeSwap: Element | null = null;

const subscribeSmall = (onChange: () => void): (() => void) => {
  const query = window.matchMedia(BP_SM);
  const listener = () => {
    focusBeforeSwap = document.activeElement;
    onChange();
  };
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
const smallSnapshot = (): boolean => window.matchMedia(BP_SM).matches;
/** Phone first: without a window the cards are rendered. */
const smallServerSnapshot = (): boolean => false;

/** CMP-207 RowResolutionDialog: set the date, unit, load and repetitions of one row (reps ≥ 1, load ≥ 0, D-352). */
function RowDialog({
  row,
  onConfirm,
  onClose,
}: {
  row: PreviewRow;
  onConfirm: (fix: RowFix) => void;
  onClose: () => void;
}): ReactElement {
  const [date, setDate] = useState<string>(row.date ?? '');
  const [unit, setUnit] = useState<LoadUnit | null>(row.unit);
  const [load, setLoad] = useState<string>(row.load ? row.load.replace('.', ',') : '');
  const [reps, setReps] = useState<string>(row.reps === null ? '' : String(row.reps));
  const [shown, setShown] = useState(false);
  // What the dialog opened with: anything else is unsaved input.
  const [opening] = useState(() => JSON.stringify([date, unit, load, reps]));
  const [box, refused] = useFocusRefusal<HTMLDivElement>();

  const parsedDate = parseCivilDate(date);
  const parsedLoad = parseDecimalRo(load);
  const loadError = !parsedLoad.ok ? t('form.number') : parsedLoad.value.startsWith('-') ? t('form.notNegative') : null;
  const parsedReps = parseReps(reps);
  const repsError = parsedReps.ok
    ? null
    : t(parsedReps.error === 'below_one' ? 'active.repsMin' : 'active.repsInteger');
  const errors = {
    date: parsedDate.ok ? null : t('import.dateRequired'),
    unit: unit ? null : t('active.unitRequired'),
    load: loadError,
    reps: repsError,
  };
  const valid = Object.values(errors).every((e) => e === null);
  const show = (e: string | null) => (shown && e ? { error: e } : {});

  return (
    <Dialog
      open
      title={t('import.row', { n: String(row.rowNumber) })}
      dirty={JSON.stringify([date, unit, load, reps]) !== opening}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            {t('import.leave')}
          </Button>
          <Button
            variant="primary"
            onPress={() => {
              setShown(true);
              if (!valid || !parsedDate.ok || !parsedLoad.ok || !parsedReps.ok || !unit) return refused();
              onConfirm({ date: parsedDate.value, unit, load: parsedLoad.value, reps: parsedReps.value });
            }}
          >
            {t('import.confirmRow')}
          </Button>
        </>
      }
    >
      <RawRowsTable rows={[row.cells]} caption={t('import.original')} />
      <div ref={box} style={{ display: 'contents' }}>
        <TextField label={t('import.field.date')} type="date" value={date} onChange={setDate} {...show(errors.date)} />
        <ChoiceGroup<LoadUnit>
          legend={t('import.field.unit')}
          value={unit}
          options={[
            { value: 'kg', label: 'kg' },
            { value: 'lb', label: 'lb' },
          ]}
          onChange={setUnit}
          {...show(errors.unit)}
        />
        <TextField
          label={t('import.field.load')}
          inputMode="decimal"
          value={load}
          onChange={setLoad}
          {...show(errors.load)}
        />
        <TextField
          label={t('import.field.reps')}
          inputMode="numeric"
          value={reps}
          onChange={setReps}
          {...show(errors.reps)}
        />
      </div>
    </Dialog>
  );
}

/** The interpreted values: the date in ro-RO, the label, "37,5 kg × 8" (BR-015: as recorded, never converted). */
function Interpretation({ row }: { row: PreviewRow }): ReactElement {
  const { load, unit, reps } = row;
  const set =
    load !== null && unit !== null && reps !== null
      ? t('set.summary', { load: formatDecimal(load), unit, reps: String(reps) })
      : load !== null && unit !== null
        ? formatQuantity(load, unit)
        : null;
  return (
    <ul className="import__cells">
      {row.date ? <li>{formatCivilDate(row.date)}</li> : null}
      {row.exerciseLabel ? <li>{row.exerciseLabel}</li> : null}
      {set ? <li>{set}</li> : null}
    </ul>
  );
}

/** The row's cells exactly as the file holds them. */
function OriginalCells({ row }: { row: PreviewRow }): ReactElement {
  return (
    <ul className="import__cells">
      {row.cells.map((cell, i) => (
        <li key={i}>{cell}</li>
      ))}
    </ul>
  );
}

/** Rows shown at a time in the preview. */
const PREVIEW_PAGE = 100;

export function PreviewScreen({ ctx }: { ctx: TransferContext }): ReactElement | null {
  const state = useWizard(ctx.accountId);
  // From `--bp-sm` the table, below it the cards; the DOM swaps because the two need different semantics.
  const wide = useSyncExternalStore(subscribeSmall, smallSnapshot, smallServerSnapshot);
  const rowsRef = useRef<HTMLElement | null>(null);
  const setRows = (element: HTMLElement | null) => {
    rowsRef.current = element;
  };
  // A focused row action that the swap removed would leave focus on the body: it moves to the rows instead.
  useLayoutEffect(() => {
    const before = focusBeforeSwap;
    focusBeforeSwap = null;
    if (before && !before.isConnected && document.activeElement === document.body) rowsRef.current?.focus();
  }, [wide]);
  const ready = stepReady(state, 4);
  const [candidates, setCandidates] = useState<{ key: string; value: ImportCandidates | 'failed' } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<RowStatus | 'all'>('all');
  const [open, setOpen] = useState<number | null>(null);
  const [limit, setLimit] = useState(PREVIEW_PAGE);
  const [rejected, setRejected] = useState<false | 'rejected' | 'consent'>(false);
  useEffect(() => {
    if (!ready) ctx.nav.go(ctx.nav.file, { replace: true });
  }, [ready, ctx.nav]);

  // Interpreted and built once per wizard state and read, not on every render (A4-15).
  const rows = useMemo(() => rowsOf(state), [state]);
  const fingerprints = rows?.map((r) => r.fingerprint) ?? [];
  const dates = [...new Set((rows ?? []).flatMap((r) => (r.date ? [r.date] : [])))];
  const key = JSON.stringify([fingerprints, dates]);
  useEffect(() => {
    if (!ctx.online || fingerprints.length === 0) return;
    let live = true;
    void ctx.data
      .getImportCandidates({ fingerprints, dates })
      .then((r) => live && setCandidates({ key, value: r.ok ? r.value : 'failed' }));
    return () => {
      live = false;
    };
    // `key` stands for the fingerprints and dates it is built from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ctx.online, ctx.data, attempt]);
  const loaded = candidates?.key === key ? candidates.value : null;
  const preview = useMemo(
    () => (rows && loaded && loaded !== 'failed' ? buildImportPreview(rows, loaded, state.links) : null),
    [rows, loaded, state.links],
  );
  if (!ready || !rows) return null;

  const counts = preview ? countStatuses(preview) : null;
  const n = counts?.ready ?? 0;
  const busy = state.phase !== 'editing';

  const fix = (rowNumber: number, change: RowFix) =>
    updateWizard((s) => ({ fixes: { ...s.fixes, [rowNumber]: { ...s.fixes[rowNumber], ...change } } }));

  const send = async () => {
    const pending = wizardState().pending;
    if (!pending) return;
    updateWizard({ phase: 'sending' });
    setRejected(false);
    const answer = await ctx.data.importWorkouts(pending.payload, {
      operationId: pending.operationId,
      accountId: ctx.accountId,
    });
    if (answer.ok) {
      updateWizard({ result: answer.value, phase: 'editing', pending: null });
      ctx.nav.go(ctx.nav.result, { replace: true });
      return;
    }
    switch (answer.error.kind) {
      case 'offline':
      case 'unconfirmed':
      case 'unauthenticated':
        // SM-5 rows 11 and 22: the outcome is unknown; the same id and payload are kept for "Încearcă din nou".
        updateWizard({ phase: 'unconfirmed' });
        return;
      default:
        // SM-5 row 20 (or not recorded on the device, C-PL-04): nothing was stored; back to the preview.
        updateWizard({ phase: 'editing', pending: null });
        setRejected(answer.error.kind === 'consent_required' ? 'consent' : 'rejected');
    }
  };

  const startImport = () => {
    const mapping = mappingOf(state.mapping);
    const { delimiter, dateOrder, decimalMark } = state.format;
    if (!preview || !mapping || !state.file || !delimiter || !dateOrder || !decimalMark) return;
    updateWizard({
      pending: {
        operationId: newOperationId(),
        payload: buildImportPayload({
          rows: preview,
          links: state.links,
          format: { delimiter, dateOrder, decimalMark },
          mapping,
          fileFingerprint: state.file.fingerprint,
          zone: ctx.zone,
          newId: () => crypto.randomUUID() as Uuid,
        }),
      },
    });
    void send();
  };

  /** Status text plus icon (never colour only) and the one action the row offers, if any. */
  const statusOf = (row: PreviewRow): ReactNode => {
    const named = (action: string) =>
      t('a11y.itemAction', { action, item: t('import.row', { n: String(row.rowNumber) }) });
    return (
      <>
        <StatusTag
          tone={STATUS_TONE[row.status]}
          {...(row.status === 'ready' ? { icon: 'check' as const } : {})}
          text={t(STATUS_TEXT[row.status])}
        />
        {busy ? null : row.status === 'needs_confirmation' ? (
          <Button variant="text" onPress={() => setOpen(row.rowNumber)} accessibleName={named(t('import.confirmRow'))}>
            {t('import.confirmRow')}
          </Button>
        ) : row.status === 'possible_duplicate' ? (
          <Button
            variant="text"
            onPress={() => fix(row.rowNumber, { importAnyway: true })}
            accessibleName={named(t('import.importAnyway'))}
          >
            {t('import.importAnyway')}
          </Button>
        ) : row.duplicateConfirmed ? (
          <Button
            variant="text"
            onPress={() => fix(row.rowNumber, { importAnyway: false })}
            accessibleName={named(t('import.leave'))}
          >
            {t('import.leave')}
          </Button>
        ) : null}
      </>
    );
  };

  const matching = preview ? preview.filter((r) => filter === 'all' || r.status === filter) : [];
  const shown = matching.slice(0, limit); // a long file is shown a page at a time
  const dialogRow = open === null ? null : (preview?.find((r) => r.rowNumber === open) ?? null);
  const blocked = !ctx.online ? t('import.needsOnline') : n === 0 ? t('import.nothingReady') : undefined;

  return (
    <WizardPage step={4} heading={t('import.previewTitle')}>
      {!ctx.online ? <p role="status">{t('import.needsOnline')}</p> : null}
      {ctx.online && loaded === null ? <LoadingState rows={3} /> : null}
      {loaded === 'failed' ? (
        <div role="alert">
          <p>{t('error.generic')}</p>
          <Button variant="secondary" onPress={() => setAttempt((x) => x + 1)}>
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
      {rejected ? <p role="alert">{t(rejected === 'consent' ? 'consent.required' : 'import.rejected')}</p> : null}
      {counts ? (
        <p>
          {t('import.counts', {
            ready: String(counts.ready),
            confirm: String(counts.needs_confirmation),
            dup: String(counts.duplicate),
            possible: String(counts.possible_duplicate),
          })}
        </p>
      ) : null}
      {preview ? (
        <>
          <ChoiceGroup<RowStatus | 'all'>
            legend={t('import.filter')}
            value={filter}
            options={[
              { value: 'all', label: t('import.filter.all') },
              ...ROW_STATUSES.map((s) => ({ value: s, label: t(STATUS_TEXT[s]) })),
            ]}
            onChange={(next) => {
              setFilter(next);
              setLimit(PREVIEW_PAGE);
            }}
          />
          {wide ? (
            <div
              ref={setRows}
              className="import__scroll"
              role="region"
              aria-label={t('import.previewTitle')}
              tabIndex={0}
            >
              <table className="import__table import__preview">
                <thead>
                  <tr>
                    <th scope="col">{t('import.rowHeader')}</th>
                    <th scope="col">{t('import.original')}</th>
                    <th scope="col">{t('import.interpreted')}</th>
                    <th scope="col">{t('import.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((row) => (
                    <tr key={row.rowNumber}>
                      <th scope="row">{row.rowNumber}</th>
                      <td>
                        <OriginalCells row={row} />
                      </td>
                      <td>
                        <Interpretation row={row} />
                      </td>
                      <td>{statusOf(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ul ref={setRows} className="import__cards" aria-label={t('import.previewTitle')} tabIndex={-1}>
              {shown.map((row) => (
                <li key={row.rowNumber} className="import__card">
                  <dl>
                    <dt>{t('import.rowHeader')}</dt>
                    <dd>{row.rowNumber}</dd>
                    <dt>{t('import.original')}</dt>
                    <dd>
                      <OriginalCells row={row} />
                    </dd>
                    <dt>{t('import.interpreted')}</dt>
                    <dd>
                      <Interpretation row={row} />
                    </dd>
                    <dt>{t('import.status')}</dt>
                    <dd>{statusOf(row)}</dd>
                  </dl>
                </li>
              ))}
            </ul>
          )}
          {matching.length > shown.length ? (
            <Button variant="secondary" onPress={() => setLimit((n) => n + PREVIEW_PAGE)}>
              {t('import.showMore', { shown: String(shown.length), total: String(matching.length) })}
            </Button>
          ) : null}
        </>
      ) : null}
      <div role="status">
        {state.phase === 'sending' ? <p>{t('import.importing')}</p> : null}
        {state.phase === 'unconfirmed' ? <p>{t('import.unconfirmed')}</p> : null}
      </div>
      <WizardActions
        ctx={ctx}
        state={state}
        back={ctx.nav.exercises}
        extra={
          state.phase === 'unconfirmed' ? (
            <Button variant="primary" onPress={() => void send()}>
              {t('action.retry')}
            </Button>
          ) : (
            <Button
              variant="primary"
              busy={state.phase === 'sending'}
              onPress={startImport}
              {...(blocked === undefined ? {} : { blockedReason: blocked })}
            >
              {pluralText(t('import.importN', { n: String(n) }), n)}
            </Button>
          )
        }
      />
      {dialogRow ? (
        <RowDialog
          row={dialogRow}
          onClose={() => setOpen(null)}
          onConfirm={(change) => {
            fix(dialogRow.rowNumber, change);
            setOpen(null);
          }}
        />
      ) : null}
    </WizardPage>
  );
}
