// Import 4/5, preview (SCR-053, F-023 steps 5-6; BR-019, BR-038..BR-041, SM-5 rows 6-12 and 20; native). Each row shows its
// original cells, its interpretation and one status (C-TR-05), as a card (phone first). The duplicate check (C-TR-04) is a
// read that stores nothing. "Importă" sends one command (C-TR-06) with an operation id kept across retries; while it is
// sending or unconfirmed, "Anulează importul" and "Înapoi" are not shown and "Încearcă din nou" is the only action (RV3-006).
// A definitive refusal returns to the preview with nothing stored (SM-5 row 20). The rows, the statuses and the payload come
// from @reps/domain-transfer, the same code the web runs, so the same file gives the same result.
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
  headerOf,
  mappingOf,
  rowsOf,
  stepReady,
  tableOf,
  updateWizard,
  wizardState,
} from '@reps/domain-transfer';
import { parseReps } from '@reps/domain-strength';
import { formatCivilDate, formatDecimal, formatQuantity, t, type MessageKey } from '@reps/i18n';
import { parseDecimalRo } from '@reps/shared/decimal';
import { civilDateAt, parseCivilDate } from '@reps/shared/time';
import {
  AppText,
  Button,
  ChoiceGroup,
  Screen,
  StatusBanner,
  TextField,
  useReduceMotion,
  Card,
  useAnnounce,
  useTheme,
  useModalFocus,
} from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { Modal, View, KeyboardAvoidingView, Platform } from 'react-native';
import { newOperationId } from '../../platform/commands.ts';
import { newId } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { confirmDiscard } from '../confirm-discard.ts';
import { LoadingLine, Row } from '../ui.tsx';
import {
  pluralText,
  RawRowsTable,
  rowSpoken,
  useHoldWhileSending,
  useStepRedirect,
  useTransferContext,
  WizardActions,
  WizardPage,
  type TransferContext,
} from './shared.tsx';
import { useWizard } from './wizard-hooks.ts';
import { RetryBlock } from '../RetryBlock.tsx';

const STATUS_TEXT: Record<RowStatus, MessageKey> = {
  ready: 'import.status.ready',
  needs_confirmation: 'import.status.confirm',
  duplicate: 'import.status.duplicate',
  possible_duplicate: 'import.status.possible',
  unresolved_exercise: 'import.status.unresolved',
};

/** CMP-207 RowResolutionDialog: set the date, unit, load and repetitions of one row (reps ≥ 1, load ≥ 0, D-352). */
function RowDialog({
  row,
  header,
  today,
  onConfirm,
  onClose,
  reduceMotion,
}: {
  row: PreviewRow;
  header: ReadonlyArray<string> | null;
  /** Where the date picker opens when the row has no readable date. */
  today: string;
  onConfirm: (fix: RowFix) => void;
  onClose: () => void;
  /** Read by the step, so it is known before the dialog mounts and starts its animation. */
  reduceMotion: boolean;
}) {
  const [date, setDate] = useState<string>(row.date ?? '');
  const [unit, setUnit] = useState<LoadUnit | null>(row.unit);
  const [load, setLoad] = useState<string>(row.load ? row.load.replace('.', ',') : '');
  const [reps, setReps] = useState<string>(row.reps === null ? '' : String(row.reps));
  const [shown, setShown] = useState(false);
  const { titleRef, focusTitle } = useModalFocus(true);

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
  const show = (e: string | null) => (shown && e ? { errorText: e } : {});
  const dirty =
    date !== (row.date ?? '') ||
    unit !== row.unit ||
    load !== (row.load ? row.load.replace('.', ',') : '') ||
    reps !== (row.reps === null ? '' : String(row.reps));
  const close = () => (dirty ? confirmDiscard(onClose) : onClose());

  return (
    <Modal visible animationType={reduceMotion ? 'fade' : 'slide'} onRequestClose={close} onShow={focusTitle}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'android' ? 'padding' : undefined}
        style={{ flex: 1 }}
        accessibilityViewIsModal
        onAccessibilityEscape={close}
      >
        <Screen scroll>
          <AppText ref={titleRef} accessibilityRole="header" variant="title">
            {t('import.row', { n: String(row.rowNumber) })}
          </AppText>
          <RawRowsTable rows={[row.cells]} caption={t('import.original')} header={header} />
          <DateField
            label={t('import.field.date')}
            initial={today}
            value={date}
            onChange={setDate}
            {...show(errors.date)}
          />
          <ChoiceGroup<LoadUnit>
            layout="stack"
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
            keyboardType="decimal-pad"
            value={load}
            onChangeText={setLoad}
            {...show(errors.load)}
          />
          <TextField
            label={t('import.field.reps')}
            keyboardType="number-pad"
            value={reps}
            onChangeText={setReps}
            {...show(errors.reps)}
          />
          <Row>
            <Button
              label={t('import.confirmRow')}
              onPress={() => {
                setShown(true);
                if (!valid || !parsedDate.ok || !parsedLoad.ok || !parsedReps.ok || !unit) return;
                onConfirm({ date: parsedDate.value, unit, load: parsedLoad.value, reps: parsedReps.value });
              }}
            />
            <Button label={t('import.leave')} variant="secondary" onPress={close} />
          </Row>
        </Screen>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** The interpreted values: the date in ro-RO, the label, "37,5 kg × 8" (BR-015: as recorded, never converted). */
function Interpretation({ row }: { row: PreviewRow }) {
  const { load, unit, reps } = row;
  const set =
    load !== null && unit !== null && reps !== null
      ? t('set.summary', { load: formatDecimal(load), unit, reps: String(reps) })
      : load !== null && unit !== null
        ? formatQuantity(load, unit)
        : null;
  const parts = [row.date ? formatCivilDate(row.date) : null, row.exerciseLabel || null, set].filter(
    (p): p is string => p !== null,
  );
  return <AppText>{parts.join(' · ')}</AppText>;
}

export function PreviewScreen() {
  const host = useTransferContext();
  if ('redirect' in host) return host.redirect;
  return <PreviewStep ctx={host.ctx} />;
}

function PreviewStep({ ctx }: { ctx: TransferContext }) {
  const theme = useTheme();
  const state = useWizard(ctx.accountId);
  useHoldWhileSending(state.phase);
  const reduceMotion = useReduceMotion();
  const ready = stepReady(state, 4);
  const [candidates, setCandidates] = useState<{ key: string; value: ImportCandidates | 'failed' } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<RowStatus | 'all'>('all');
  const [open, setOpen] = useState<number | null>(null);
  const [rejected, setRejected] = useState<false | 'rejected' | 'consent'>(false);
  useStepRedirect(ready, ctx.nav);
  useAnnounce(state.phase === 'sending' ? t('import.importing') : null);

  const rows = rowsOf(state);
  const header = headerOf(state, tableOf(state));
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
  if (!ready || !rows) return null;

  const loaded = candidates?.key === key ? candidates.value : null;
  const preview = loaded && loaded !== 'failed' ? buildImportPreview(rows, loaded, state.links) : null;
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
          newId,
        }),
      },
    });
    void send();
  };

  const shown = preview ? preview.filter((r) => filter === 'all' || r.status === filter) : [];
  const dialogRow = open === null ? null : (preview?.find((r) => r.rowNumber === open) ?? null);
  const blocked = !ctx.online ? t('import.needsOnline') : n === 0 ? t('import.nothingReady') : undefined;

  /** Every row has the same button texts: the screen-reader name says which row the button acts on. */
  const named = (row: PreviewRow, action: string) => ({
    label: action,
    accessibilityLabel: t('a11y.itemAction', { action, item: t('import.row', { n: String(row.rowNumber) }) }),
  });

  const rowCard = (row: PreviewRow) => (
    <Card>
      <AppText variant="caption" color="muted">
        {[t('import.rowHeader'), String(row.rowNumber)].join(' ')}
      </AppText>
      <AppText variant="caption" color="muted">
        {t('import.original')}
      </AppText>
      <AppText variant="caption" accessibilityLabel={rowSpoken(row.cells, header)}>
        {row.cells.join(' | ')}
      </AppText>
      <AppText variant="caption" color="muted">
        {t('import.interpreted')}
      </AppText>
      <Interpretation row={row} />
      <AppText color={row.status === 'ready' ? 'ok' : 'muted'}>{t(STATUS_TEXT[row.status])}</AppText>
      {busy ? null : row.status === 'needs_confirmation' ? (
        <Button {...named(row, t('import.confirmRow'))} variant="secondary" onPress={() => setOpen(row.rowNumber)} />
      ) : row.status === 'possible_duplicate' ? (
        <Button
          {...named(row, t('import.importAnyway'))}
          variant="secondary"
          onPress={() => fix(row.rowNumber, { importAnyway: true })}
        />
      ) : row.duplicateConfirmed ? (
        <Button
          {...named(row, t('import.leave'))}
          variant="secondary"
          onPress={() => fix(row.rowNumber, { importAnyway: false })}
        />
      ) : null}
    </Card>
  );

  const footer = (
    <>
      {state.phase === 'sending' ? <AppText>{t('import.importing')}</AppText> : null}
      {state.phase === 'unconfirmed' ? <StatusBanner message={t('import.unconfirmed')} /> : null}
      <WizardActions
        ctx={ctx}
        state={state}
        extra={
          state.phase === 'unconfirmed' ? (
            <Button label={t('action.retry')} onPress={() => void send()} />
          ) : (
            <View style={{ gap: theme.spacing.space1 }}>
              {blocked ? (
                <AppText variant="caption" color="muted">
                  {blocked}
                </AppText>
              ) : null}
              <Button
                label={pluralText(t('import.importN', { n: String(n) }), n)}
                onPress={startImport}
                disabled={blocked !== undefined || state.phase === 'sending'}
              />
            </View>
          )
        }
      />
    </>
  );

  return (
    <>
      <WizardPage
        step={4}
        heading={t('import.previewTitle')}
        back={busy ? undefined : () => ctx.nav.go(ctx.nav.exercises)}
        list={{ data: shown, keyExtractor: (row) => String(row.rowNumber), renderItem: rowCard, footer }}
      >
        {!ctx.online ? <StatusBanner message={t('import.needsOnline')} /> : null}
        {ctx.online && loaded === null ? <LoadingLine /> : null}
        {loaded === 'failed' ? <RetryBlock onRetry={() => setAttempt((x) => x + 1)} /> : null}
        {rejected ? (
          <StatusBanner tone="error" message={t(rejected === 'consent' ? 'consent.required' : 'import.rejected')} />
        ) : null}
        {counts ? (
          <AppText>
            {t('import.counts', {
              ready: String(counts.ready),
              confirm: String(counts.needs_confirmation),
              dup: String(counts.duplicate),
              possible: String(counts.possible_duplicate),
            })}
          </AppText>
        ) : null}
        {preview ? (
          <ChoiceGroup<RowStatus | 'all'>
            layout="stack"
            legend={t('import.filter')}
            value={filter}
            options={[
              { value: 'all', label: t('import.filter.all') },
              ...ROW_STATUSES.map((s) => ({ value: s, label: t(STATUS_TEXT[s]) })),
            ]}
            onChange={setFilter}
          />
        ) : null}
      </WizardPage>
      {dialogRow ? (
        <RowDialog
          row={dialogRow}
          header={header}
          reduceMotion={reduceMotion}
          today={civilDateAt(ctx.now(), ctx.zone)}
          onClose={() => setOpen(null)}
          onConfirm={(change) => {
            fix(dialogRow.rowNumber, change);
            setOpen(null);
          }}
        />
      ) : null}
    </>
  );
}
