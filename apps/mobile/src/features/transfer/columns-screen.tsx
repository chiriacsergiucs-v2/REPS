// Import 2/5, columns (SCR-051, F-023 step 3, E2; SM-5 row 4; native). Each field is a choice over the file's columns, with
// the first non-empty cell of the chosen column as an example (original text). The unit comes from a column or is one fixed
// unit for every row (BR-039). "Continuă" is disabled until the required fields are mapped and says which are missing.
import {
  type LoadUnit,
  headerOf,
  loadInterpretationOf,
  missingFields,
  stepReady,
  tableOf,
  updateWizard,
  type LoadDraft,
  type MappingDraft,
} from '@reps/domain-transfer';
import { t, type MessageKey } from '@reps/i18n';
import { AppText, ChoiceGroup, TextField, useTheme } from '@reps/ui-native';
import { View } from 'react-native';
import {
  columnName,
  useHoldWhileSending,
  useStepRedirect,
  useTransferContext,
  WizardActions,
  WizardPage,
  type TransferContext,
} from './shared.tsx';
import { useWizard } from './wizard-hooks.ts';

type ColumnField = 'date' | 'exercise' | 'load' | 'reps' | 'setOrder' | 'session' | 'unitColumn';

const FIELD_TEXT: Record<'date' | 'exercise' | 'load' | 'unit' | 'reps', MessageKey> = {
  date: 'import.field.date',
  exercise: 'import.field.exercise',
  load: 'import.field.load',
  unit: 'import.field.unit',
  reps: 'import.field.reps',
};

const NONE = '';

function ColumnSelect({
  label,
  value,
  columns,
  sample,
  header,
  onChange,
}: {
  label: string;
  value: number | null;
  columns: number;
  sample: (column: number) => string;
  header: ReadonlyArray<string> | null;
  onChange: (column: number | null) => void;
}) {
  const theme = useTheme();
  const example = value === null ? '' : sample(value);
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <ChoiceGroup<string>
        layout="stack"
        legend={label}
        value={value === null ? NONE : String(value)}
        options={[
          { value: NONE, label: t('import.chooseColumn') },
          ...Array.from({ length: columns }, (_, i) => ({ value: String(i), label: columnName(i, header) })),
        ]}
        onChange={(v) => onChange(v === NONE ? null : Number(v))}
      />
      {example ? (
        <AppText variant="caption" color="muted">
          {t('import.sample', { value: example })}
        </AppText>
      ) : null}
    </View>
  );
}

export function ColumnsScreen() {
  const host = useTransferContext();
  if ('redirect' in host) return host.redirect;
  return <ColumnsStep ctx={host.ctx} />;
}

function ColumnsStep({ ctx }: { ctx: TransferContext }) {
  const state = useWizard(ctx.accountId);
  useHoldWhileSending(state.phase);
  const ready = stepReady(state, 2);
  useStepRedirect(ready, ctx.nav);
  const table = tableOf(state);
  if (!ready || !table) return null;

  const columns = table.rows.reduce((max, row) => Math.max(max, row.length), 0);
  const header = headerOf(state, table);
  const dataRows = header ? table.rows.slice(1) : table.rows;
  const sample = (column: number) => dataRows.map((row) => row[column] ?? '').find((cell) => cell.trim() !== '') ?? '';
  const m = state.mapping;
  const set = (change: Partial<MappingDraft>) =>
    updateWizard((s) => ({ mapping: { ...s.mapping, ...change }, fixes: {} }));
  const select = (field: ColumnField, key: MessageKey) => (
    <ColumnSelect
      label={t(key)}
      value={m[field]}
      columns={columns}
      sample={sample}
      header={header}
      onChange={(column) => set({ [field]: column })}
    />
  );
  const setReading = (change: Partial<LoadDraft>) =>
    updateWizard((s) => ({ loadReading: { ...s.loadReading, ...change }, fixes: {} }));
  const reading = loadInterpretationOf(state.loadReading);
  const missing = missingFields(m);
  const message = missing.length
    ? t('import.requiredMissing', { fields: missing.map((f) => t(FIELD_TEXT[f])).join(', ') })
    : reading.ok
      ? undefined
      : t('import.loadReadingMissing');
  const massError = (field: 'bar' | 'collars') => {
    const code = reading.ok ? null : reading[field];
    // Shown once the field has been typed in; an empty field is explained by the reason next to "Continuă".
    if (code === null || (code === 'not_a_number' && state.loadReading[field].trim() === '')) return {};
    return { errorText: t(code === 'negative' ? 'form.notNegative' : 'form.number') };
  };

  return (
    <WizardPage
      step={2}
      heading={t('import.mapTitle')}
      back={state.phase === 'editing' ? () => ctx.nav.go(ctx.nav.file) : undefined}
    >
      {select('date', 'import.field.date')}
      {select('exercise', 'import.field.exercise')}
      {select('load', 'import.field.load')}
      <ChoiceGroup<'column' | 'fixed'>
        layout="stack"
        legend={t('import.field.unit')}
        value={m.unitSource}
        options={[
          { value: 'column', label: t('import.unitFromColumn') },
          { value: 'fixed', label: t('import.unitFixed') },
        ]}
        onChange={(unitSource) => set({ unitSource })}
      />
      {m.unitSource === 'column' ? select('unitColumn', 'import.field.unit') : null}
      {m.unitSource === 'fixed' ? (
        <ChoiceGroup<LoadUnit>
          layout="stack"
          legend={t('import.unitFixed')}
          value={m.unitFixed}
          options={[
            { value: 'kg', label: 'kg' },
            { value: 'lb', label: 'lb' },
          ]}
          onChange={(unitFixed) => set({ unitFixed })}
        />
      ) : null}
      <ChoiceGroup<'total' | 'perSide'>
        layout="stack"
        legend={t('import.loadReading')}
        value={state.loadReading.kind}
        options={[
          { value: 'total', label: t('import.loadTotal') },
          { value: 'perSide', label: t('import.loadPerSide') },
        ]}
        onChange={(kind) => setReading({ kind })}
      />
      {state.loadReading.kind === null ? (
        <AppText variant="caption" color="muted">
          {t('import.loadReadingHint')}
        </AppText>
      ) : null}
      {state.loadReading.kind === 'perSide' ? (
        <>
          <TextField
            label={t('import.barMass')}
            keyboardType="decimal-pad"
            value={state.loadReading.bar}
            onChangeText={(bar) => setReading({ bar })}
            {...massError('bar')}
          />
          <TextField
            label={t('import.collarsMass')}
            keyboardType="decimal-pad"
            value={state.loadReading.collars}
            onChangeText={(collars) => setReading({ collars })}
            {...massError('collars')}
          />
        </>
      ) : null}
      {select('reps', 'import.field.reps')}
      {select('setOrder', 'import.field.order')}
      {select('session', 'import.field.session')}
      <WizardActions ctx={ctx} state={state} onContinue={() => ctx.nav.go(ctx.nav.exercises)} blockedReason={message} />
    </WizardPage>
  );
}
