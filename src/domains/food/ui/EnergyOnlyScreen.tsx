// SCR-013 Energy only (F-033; screens.md): a number that is already the energy of the whole portion eaten. Save needs
// the "whole portion" confirmation (D-341, BR-013); the entry's nutrients stay unknown (BR-008). Also the edit form
// of a saved energy-only entry (C-FO-02 with its route unchanged).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '../../../platform/i18n/index.ts';
import {
  Button,
  Checkbox,
  ChoiceGroup,
  ConfirmDialog,
  NumberField,
  SaveStatus,
  TextField,
  useToast,
} from '../../../ui-kit/index.ts';
import type { OperationId } from '../../../shared/ids.ts';
import type { CivilDate } from '../../../shared/time.ts';
import { validateFoodEntryInput, type EnergyOnlyDraft } from '../model/index.ts';
import type { EnergyOnlyInput, EnergyUnit, FoodEntry, FoodField } from '../model/types.ts';
import {
  afterDialogClosed,
  dateOr,
  decimalText,
  elapsedSince,
  UNIT_KEY,
  valueMessage,
  type FoodContext,
} from './shared.ts';
import { pendingKey } from '../../../platform/commands/index.ts';
import { useSave } from './use-save.ts';
import './food.css';

export interface EnergyOnlyScreenProps extends FoodContext {
  /** `?data=`: the journal date to start from (D-306 default: today). */
  date: CivilDate | null;
  /** Edit mode: the saved energy-only entry. */
  entry?: FoodEntry;
}

const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];
const ORDER: ReadonlyArray<FoodField> = ['labelEnergyValue', 'energyUnit', 'wholePortionConfirmed', 'journalDate'];

export function EnergyOnlyScreen(props: EnergyOnlyScreenProps): ReactElement {
  const { data, accountId, nav, today, zone, online, entry } = props;
  const toast = useToast();
  // The form's opening time on the device (AC-F014-07), taken once after mount.
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);
  const [draft, setDraft] = useState<EnergyOnlyDraft>(() => ({
    route: 'energy_only',
    foodName: entry?.foodName ?? '',
    labelEnergyValue: entry ? decimalText(entry.labelEnergyValue) : '',
    energyUnit: entry?.energyUnit ?? null,
    wholePortionConfirmed: entry !== undefined,
    journalDate: entry?.journalDate ?? props.date ?? today,
    entryZone: entry?.entryZone ?? zone,
  }));
  const [showAll, setShowAll] = useState(false);
  const [touchedValue, setTouchedValue] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [leave, setLeave] = useState<'discard' | 'unconfirmed' | null>(null);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const fieldRefs = useRef<Partial<Record<FoodField, HTMLDivElement | null>>>({});
  const title = entry ? 'food.form.title.edit' : 'food.energy.title';

  useEffect(() => {
    document.title = `${t(title)} · ${t('shell.wordmark')}`;
  }, [title]);

  const cycle = useSave<FoodEntry>((saved) => {
    setDirty(false);
    nav.go(nav.day(saved.journalDate), { replace: true });
    setTimeout(() => toast.show({ tone: 'ok', text: t('food.saved') }), 0);
  });

  const checked = validateFoodEntryInput(draft);
  const problems: Partial<Record<FoodField, MessageKey>> = {};
  if (!checked.ok) {
    for (const p of checked.error) {
      problems[p.field] ??=
        p.field === 'labelEnergyValue'
          ? valueMessage(draft.labelEnergyValue)
          : p.field === 'energyUnit'
            ? 'food.form.unitRequired'
            : p.field === 'wholePortionConfirmed'
              ? 'food.energy.confirmHint'
              : 'error.generic';
    }
  }
  const first = ORDER.find((field) => problems[field]);
  const locked = cycle.locked;
  const update = (next: Partial<EnergyOnlyDraft>) => {
    if (locked) return;
    setDirty(true);
    setNotice(null);
    setDraft((d) => ({ ...d, ...next }));
  };

  const onSave = () => {
    if (!online) {
      setNotice('error.offlineWrite');
      return;
    }
    const valid = validateFoodEntryInput(draft, entry ? {} : { elapsedMs: elapsedSince(openedAt.current) });
    if (!valid.ok || valid.value.route !== 'energy_only') return;
    const input: EnergyOnlyInput = valid.value;
    const opts = (operationId: OperationId) => ({ operationId, accountId });
    if (entry) {
      const base = cycle.conflict?.revision ?? entry.revision;
      const revise = { entryId: entry.id, baseRevision: base, input };
      cycle.save((id) => data.reviseFoodEntry(revise, opts(id)), {
        key: pendingKey(accountId, 'food_revise_entry', entry.id),
        payload: revise,
      });
    } else {
      cycle.save((id) => data.saveFoodEntry(input, opts(id)), {
        key: pendingKey(accountId, 'food_save_entry', 'new'),
        payload: input,
      });
    }
  };

  const onBlocked = () => {
    setShowAll(true);
    if (!first) return;
    setNotice(problems[first] ?? null);
    fieldRefs.current[first]?.querySelector<HTMLElement>('input')?.focus();
  };

  const back = () => {
    if (cycle.state.kind === 'unconfirmed') setLeave('unconfirmed');
    else if (dirty) setLeave('discard');
    else nav.back(nav.day(dateOr(draft.journalDate, today)));
  };

  const valueError = problems.labelEnergyValue && (showAll || touchedValue) ? t(problems.labelEnergyValue) : undefined;
  const blockedReason = first ? t(problems[first] ?? 'error.generic') : locked ? t('state.unconfirmed') : undefined;

  return (
    <div className="screen food food--form">
      <button type="button" className="btn btn--text back" onClick={back}>
        <span className="btn__label">{t('action.back')}</span>
      </button>
      <h1 tabIndex={-1} className="screen__title">
        {t(title)}
      </h1>
      {cycle.conflict ? <p role="alert">{t('conflict.title')}</p> : null}
      <form className="food" noValidate onSubmit={(event) => event.preventDefault()}>
        <div className="food__row">
          <div
            ref={(el) => {
              fieldRefs.current.labelEnergyValue = el;
            }}
          >
            <NumberField
              label={t('food.energy.value')}
              value={draft.labelEnergyValue}
              onChange={(labelEnergyValue) => !locked && update({ labelEnergyValue })}
              onBlur={() => setTouchedValue(true)}
              {...(valueError ? { error: valueError } : {})}
            />
          </div>
          <div
            ref={(el) => {
              fieldRefs.current.energyUnit = el;
            }}
          >
            <ChoiceGroup
              legend={t('food.form.unit')}
              value={draft.energyUnit}
              options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
              onChange={(energyUnit) => !locked && update({ energyUnit })}
              {...(showAll && problems.energyUnit ? { error: t(problems.energyUnit) } : {})}
            />
          </div>
        </div>
        <TextField
          label={t('food.energy.description')}
          value={draft.foodName}
          readOnly={locked}
          onChange={(foodName) => update({ foodName })}
        />
        <div
          ref={(el) => {
            fieldRefs.current.wholePortionConfirmed = el;
          }}
        >
          <Checkbox
            label={t('food.energy.confirm')}
            checked={draft.wholePortionConfirmed}
            onChange={(wholePortionConfirmed) => !locked && update({ wholePortionConfirmed })}
            {...(draft.wholePortionConfirmed ? {} : { hint: t('food.energy.confirmHint') })}
          />
        </div>
        <TextField
          label={t('food.form.date')}
          type="date"
          value={draft.journalDate}
          readOnly={locked}
          onChange={(journalDate) => update({ journalDate })}
        />
        <SaveStatus state={cycle.state} />
        {notice ? (
          <p role="alert" className="field__error">
            {t(notice)}
          </p>
        ) : null}
        <Button
          variant="primary"
          busy={cycle.state.kind === 'saving'}
          onPress={onSave}
          onBlockedPress={onBlocked}
          {...(blockedReason !== undefined ? { blockedReason } : {})}
        >
          {t(entry ? 'action.saveChanges' : 'food.form.save')}
        </Button>
        {entry ? null : (
          <a className="link link--standalone" href={nav.href(nav.add({ date: dateOr(draft.journalDate, today) }))}>
            {t('food.add.label')}
          </a>
        )}
      </form>
      <ConfirmDialog
        open={leave === 'discard'}
        title={t('food.form.discard.title')}
        confirmLabel={t('food.form.discard')}
        cancelLabel={t('food.form.keepEditing')}
        tone="danger"
        onConfirm={() => {
          setLeave(null);
          afterDialogClosed(() => nav.back(nav.day(dateOr(draft.journalDate, today))));
        }}
        onCancel={() => setLeave(null)}
      />
      <ConfirmDialog
        open={leave === 'unconfirmed'}
        title={t('food.form.leaveUnconfirmed')}
        confirmLabel={t('food.form.checkDay')}
        cancelLabel={t('food.form.stay')}
        tone="neutral"
        onConfirm={() => {
          setLeave(null);
          afterDialogClosed(() => nav.go(nav.day(dateOr(draft.journalDate, today)), { replace: true }));
        }}
        onCancel={() => setLeave(null)}
      />
    </div>
  );
}
