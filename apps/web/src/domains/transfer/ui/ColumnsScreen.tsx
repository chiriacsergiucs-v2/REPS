// SCR-051 Import 2/5 — columns (F-023 step 3, E2; SM-5 row 4; screens.md). Each field is a labelled select over the
// file's columns, with the first non-empty cell of the chosen column as an example (original text). The unit comes
// from a column or is one fixed unit for every row (BR-039). "Continuă" is aria-disabled until the required fields
// are mapped; pressing it then announces which are missing (UIAC-SCR051-01).
import { useEffect, useId, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { ChoiceGroup, TextField } from '../../../ui-kit/index.ts';
import type { LoadUnit } from '@reps/domain-transfer/model';
import { columnName, WizardActions, WizardPage, type TransferContext } from './shared.tsx';
import {
  headerOf,
  loadInterpretationOf,
  missingFields,
  stepReady,
  tableOf,
  updateWizard,
  type LoadDraft,
  type MappingDraft,
} from '@reps/domain-transfer';
import { useWizard } from './wizard-hooks.ts';
import './transfer.css';

type ColumnField = 'date' | 'exercise' | 'load' | 'reps' | 'setOrder' | 'session' | 'unitColumn';

const FIELD_TEXT: Record<'date' | 'exercise' | 'load' | 'unit' | 'reps', MessageKey> = {
  date: 'import.field.date',
  exercise: 'import.field.exercise',
  load: 'import.field.load',
  unit: 'import.field.unit',
  reps: 'import.field.reps',
};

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
}): ReactElement {
  const id = useId();
  const sampleId = `${id}-sample`;
  const example = value === null ? '' : sample(value);
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      <select
        id={id}
        className="field__input"
        value={value === null ? '' : String(value)}
        aria-describedby={example ? sampleId : undefined}
        onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))}
      >
        <option value="">{t('import.chooseColumn')}</option>
        {Array.from({ length: columns }, (_, i) => (
          <option key={i} value={String(i)}>
            {columnName(i, header)}
          </option>
        ))}
      </select>
      {example ? (
        <p id={sampleId} className="field__hint">
          {t('import.sample', { value: example })}
        </p>
      ) : null}
    </div>
  );
}

export function ColumnsScreen({ ctx }: { ctx: TransferContext }): ReactElement | null {
  const state = useWizard(ctx.accountId);
  const [announce, setAnnounce] = useState(false);
  const ready = stepReady(state, 2);
  useEffect(() => {
    if (!ready) ctx.nav.go(ctx.nav.file, { replace: true });
  }, [ready, ctx.nav]);
  const table = tableOf(state);
  if (!ready || !table) return null;

  const columns = table.rows.reduce((max, row) => Math.max(max, row.length), 0);
  const header = headerOf(state, table);
  const dataRows = header ? table.rows.slice(1) : table.rows;
  const sample = (column: number) => dataRows.map((row) => row[column] ?? '').find((cell) => cell.trim() !== '') ?? '';
  const m = state.mapping;
  const set = (change: Partial<MappingDraft>) => {
    setAnnounce(false);
    updateWizard((s) => ({ mapping: { ...s.mapping, ...change }, fixes: {} }));
  };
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
  const setReading = (change: Partial<LoadDraft>) => {
    setAnnounce(false);
    updateWizard((s) => ({ loadReading: { ...s.loadReading, ...change }, fixes: {} }));
  };
  const reading = loadInterpretationOf(state.loadReading);
  const missing = missingFields(m);
  const message = missing.length
    ? t('import.requiredMissing', { fields: missing.map((f) => t(FIELD_TEXT[f])).join(', ') })
    : reading.ok
      ? undefined
      : t('import.loadReadingMissing');
  const massError = (field: 'bar' | 'collars') => {
    const code = reading.ok ? null : reading[field];
    // Shown once the field has been typed in; an empty field is announced by "Continuă" (the alert above).
    if (code === null || (code === 'not_a_number' && state.loadReading[field].trim() === '')) return {};
    return { error: t(code === 'negative' ? 'form.notNegative' : 'form.number') };
  };

  return (
    <WizardPage step={2} heading={t('import.mapTitle')}>
      <div className="import__fields">
        {select('date', 'import.field.date')}
        {select('exercise', 'import.field.exercise')}
        {select('load', 'import.field.load')}
        <div className="field">
          <ChoiceGroup<'column' | 'fixed'>
            legend={t('import.field.unit')}
            appearance="radios"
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
              legend={t('import.unitFixed')}
              value={m.unitFixed}
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'lb', label: 'lb' },
              ]}
              onChange={(unitFixed) => set({ unitFixed })}
            />
          ) : null}
        </div>
        <div className="field">
          <ChoiceGroup<'total' | 'perSide'>
            legend={t('import.loadReading')}
            appearance="radios"
            value={state.loadReading.kind}
            options={[
              { value: 'total', label: t('import.loadTotal') },
              { value: 'perSide', label: t('import.loadPerSide') },
            ]}
            onChange={(kind) => setReading({ kind })}
          />
          {state.loadReading.kind === null ? <p className="field__hint">{t('import.loadReadingHint')}</p> : null}
          {state.loadReading.kind === 'perSide' ? (
            <>
              <TextField
                label={t('import.barMass')}
                inputMode="decimal"
                value={state.loadReading.bar}
                onChange={(bar) => setReading({ bar })}
                {...massError('bar')}
              />
              <TextField
                label={t('import.collarsMass')}
                inputMode="decimal"
                value={state.loadReading.collars}
                onChange={(collars) => setReading({ collars })}
                {...massError('collars')}
              />
            </>
          ) : null}
        </div>
        {select('reps', 'import.field.reps')}
        {select('setOrder', 'import.field.order')}
        {select('session', 'import.field.session')}
      </div>
      {announce && message ? (
        <p role="alert" className="visually-hidden">
          {message}
        </p>
      ) : null}
      <WizardActions
        ctx={ctx}
        state={state}
        back={ctx.nav.file}
        onContinue={() => ctx.nav.go(ctx.nav.exercises)}
        blockedReason={message}
        onBlockedPress={() => setAnnounce(true)}
      />
    </WizardPage>
  );
}
