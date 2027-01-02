// SCR-051 Import 2/5 — columns (F-023 step 3, E2; SM-5 row 4; screens.md). Each field is a labelled select over the
// file's columns, with the first non-empty cell of the chosen column as an example (original text). The unit comes
// from a column or is one fixed unit for every row (BR-039). "Continuă" is aria-disabled until the required fields
// are mapped; pressing it then announces which are missing (UIAC-SCR051-01).
import { useEffect, useId, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { ChoiceGroup, TextField, useFocusRefusal } from '../../../ui-kit/index.ts';
import type { LoadUnit } from '@reps/domain-transfer/model';
import { columnName, WizardActions, WizardPage, type TransferContext } from './shared.tsx';
import {
  headerOf,
  columnsIssues,
  columnsOf,
  stepReady,
  tableOf,
  updateWizard,
  type LoadDraft,
  type MappingDraft,
} from '@reps/domain-transfer';
import { useHeldImport, useWizard } from './wizard-hooks.ts';
import './transfer.css';

type ColumnField = 'date' | 'exercise' | 'load' | 'reps' | 'setOrder' | 'session' | 'unitColumn';

function ColumnSelect({
  label,
  value,
  columns,
  sample,
  header,
  invalid,
  required,
  onChange,
}: {
  label: string;
  value: number | null;
  columns: number;
  sample: (column: number) => string;
  header: ReadonlyArray<string> | null;
  invalid: boolean;
  required: boolean;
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
        className={invalid ? 'field__input field__input--error' : 'field__input'}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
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
  useHeldImport(ctx, state);
  const [announce, setAnnounce] = useState(false);
  // Counts blocked presses of "Continuă": each one marks, focuses and announces again.
  const [presses, setPresses] = useState(0);
  const [box, refused] = useFocusRefusal<HTMLDivElement>();
  const ready = stepReady(state, 2);
  useEffect(() => {
    if (!ready) ctx.nav.go(ctx.nav.file, { replace: true });
  }, [ready, ctx.nav]);
  const table = tableOf(state);
  if (!ready || !table) return null;

  const header = headerOf(state, table);
  const { columns, sample } = columnsOf(table, header);
  const m = state.mapping;
  const set = (change: Partial<MappingDraft>) => {
    setAnnounce(false);
    updateWizard((s) => ({ mapping: { ...s.mapping, ...change }, fixes: {} }));
  };
  const select = (field: ColumnField, key: MessageKey, required = false) => (
    <ColumnSelect
      required={required}
      invalid={required && presses > 0 && m[field] === null}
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
  const { missing, readingMissing, massErrorKey } = columnsIssues(m, state.loadReading);
  const message = missing.length
    ? t('import.requiredMissing', { fields: missing.map((key) => t(key)).join(', ') })
    : readingMissing
      ? t('import.loadReadingMissing')
      : undefined;
  const massError = (field: 'bar' | 'collars') => {
    const key = massErrorKey(field);
    return key ? { error: t(key) } : {};
  };

  return (
    <WizardPage step={2} heading={t('import.mapTitle')}>
      <div ref={box} className="import__fields card">
        {select('date', 'import.field.date', true)}
        {select('exercise', 'import.field.exercise', true)}
        {select('load', 'import.field.load', true)}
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
          {m.unitSource === 'column' ? select('unitColumn', 'import.field.unit', true) : null}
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
        {select('reps', 'import.field.reps', true)}
        {select('setOrder', 'import.field.order')}
        {select('session', 'import.field.session')}
      </div>
      {announce && message ? (
        <p key={presses} role="alert" className="visually-hidden">
          {message}
        </p>
      ) : null}
      <WizardActions
        ctx={ctx}
        state={state}
        back={ctx.nav.file}
        onContinue={() => ctx.nav.go(ctx.nav.exercises)}
        blockedReason={message}
        onBlockedPress={() => {
          setAnnounce(true);
          setPresses((n) => n + 1);
          refused();
        }}
      />
    </WizardPage>
  );
}
