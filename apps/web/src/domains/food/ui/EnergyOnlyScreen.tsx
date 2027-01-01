// SCR-013 Energy only (F-033; screens.md): a number that is already the energy of the whole portion eaten. Save needs
// the "whole portion" confirmation (D-341, BR-013); the entry's nutrients stay unknown (BR-008). Also the edit form
// of a saved energy-only entry (C-FO-02 with its route unchanged).
import { useEffect, useRef, useState, type ComponentType, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import {
  BackControl,
  Button,
  Checkbox,
  ChoiceGroup,
  ConflictPanel,
  NumberField,
  SaveStatus,
  TextField,
  useToast,
  HeroImage,
} from '../../../ui-kit/index.ts';
import type { OperationId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import {
  type EnergyOnlyDraft,
  type EnergyOnlyInput,
  type FoodEntry,
  type FoodField,
  validateFoodEntryInput,
} from '@reps/domain-food/model';
import { dateOr, elapsedSince, energyText, UNIT_KEY, valueMessage, type FoodContext, UNITS } from './shared.ts';
import { pendingKey } from '@reps/backend';
import { tSlot } from '@reps/i18n/w4food';
import { entryDetails, entryTime, type EntryDetailsDraft } from '@reps/domain-food/model';
import type { EntryDetailsFieldsProps } from './EntryDetailsFields.tsx';
import { focusField, useFormLeave } from './form-leave.tsx';
import { useSave } from './use-save.ts';
import './food.css';

export interface EnergyOnlyScreenProps extends FoodContext {
  /** `?data=`: the journal date to start from (D-306 default: today). */
  date: CivilDate | null;
  /** Edit mode: the saved energy-only entry. */
  entry?: FoodEntry;
  /** The meal and time fields (Task 204), passed only when enabled. */
  DetailsSlot?: ComponentType<EntryDetailsFieldsProps> | undefined;
}

const ORDER: ReadonlyArray<FoodField> = ['labelEnergyValue', 'energyUnit', 'wholePortionConfirmed', 'journalDate'];

const emptyDraft = (journalDate: CivilDate, entryZone: string): EnergyOnlyDraft => ({
  route: 'energy_only',
  foodName: '',
  labelEnergyValue: '',
  energyUnit: 'kcal',
  wholePortionConfirmed: false,
  journalDate,
  entryZone,
});

const draftOf = (entry: FoodEntry): EnergyOnlyDraft => ({
  route: 'energy_only',
  foodName: entry.foodName ?? '',
  labelEnergyValue: entry.labelEnergyValue.replace('.', ','),
  energyUnit: entry.energyUnit,
  wholePortionConfirmed: true,
  journalDate: entry.journalDate,
  entryZone: entry.entryZone,
});

const detailsOf = (entry: FoodEntry | undefined): EntryDetailsDraft => ({
  mealSlotId: entry?.mealSlotId ?? null,
  time: entry ? entryTime(entry) : '',
});

export function EnergyOnlyScreen(props: EnergyOnlyScreenProps): ReactElement {
  const { data, accountId, nav, today, zone, online, entry } = props;
  const toast = useToast();
  // The form's opening time on the device (AC-F014-07), taken once after mount.
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);
  // The saved entry the form is based on: the opened one, or the current one after "drop mine" on a conflict.
  const [savedEntry, setSavedEntry] = useState(entry);
  const [draft, setDraft] = useState<EnergyOnlyDraft>(() =>
    entry ? draftOf(entry) : emptyDraft(props.date ?? today, zone),
  );
  const [details, setDetails] = useState<EntryDetailsDraft>(() => detailsOf(entry));
  const [timeError, setTimeError] = useState<string>();
  const [showAll, setShowAll] = useState(false);
  const [touchedValue, setTouchedValue] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const fieldRefs = useRef<Partial<Record<FoodField, HTMLDivElement | null>>>({});
  const title = entry ? 'food.form.title.edit' : 'food.energy.title';

  useEffect(() => {
    document.title = `${t(title)} · ${t('shell.wordmark')}`;
  }, [title]);

  // Lets the move after a save through the route guard; set below, once the guard exists.
  const releaseLeave = useRef<() => void>(() => undefined);
  const cycle = useSave<FoodEntry>((saved) => {
    setDirty(false);
    releaseLeave.current();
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
    const extra = entryDetails(details, {
      journalDate: valid.value.journalDate,
      zone: valid.value.entryZone,
      saved: savedEntry ?? null,
    });
    if (!extra.ok) return setTimeError(tSlot('food.entry.time.skipped'));
    const input: EnergyOnlyInput & typeof extra.value = { ...valid.value, ...extra.value };
    const opts = (operationId: OperationId) => ({ operationId, accountId });
    if (savedEntry) {
      const base = cycle.conflict?.revision ?? savedEntry.revision;
      const revise = { entryId: savedEntry.id, baseRevision: base, input };
      cycle.save((id) => data.reviseFoodEntry(revise, opts(id)), {
        key: pendingKey(accountId, 'food_revise_entry', savedEntry.id),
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
    focusField(fieldRefs.current[first]);
  };

  const { back, dialogs, release } = useFormLeave({
    nav,
    journalDate: draft.journalDate,
    today,
    unconfirmed: cycle.state.kind === 'unconfirmed',
    dirty,
  });
  useEffect(() => {
    releaseLeave.current = release;
  }, [release]);

  const valueError = problems.labelEnergyValue && (showAll || touchedValue) ? t(problems.labelEnergyValue) : undefined;
  const blockedReason = first ? t(problems[first] ?? 'error.generic') : locked ? t('state.unconfirmed') : undefined;

  return (
    <div className="screen food food--form">
      <BackControl label={t('action.back')} onPress={back} />
      <div className="screen-header screen-header--stacked">
        <HeroImage art="doar-energie" variant="thumb" />
        <h1 tabIndex={-1} className="screen__title">
          {t(title)}
        </h1>
      </div>
      {cycle.conflict ? (
        <ConflictPanel
          current={energyText(cycle.conflict.energyValue, cycle.conflict.energyUnit)}
          mine={[draft.labelEnergyValue, draft.energyUnit ? t(UNIT_KEY[draft.energyUnit]) : ''].join(' ')}
          onReapply={() => onSave()}
          onDrop={() => {
            if (cycle.conflict) {
              setSavedEntry(cycle.conflict);
              setDraft(draftOf(cycle.conflict));
              setDetails(detailsOf(cycle.conflict));
              setDirty(false);
            }
            cycle.clearConflict();
          }}
        />
      ) : null}
      <form className="card food b5-energy" noValidate onSubmit={(event) => event.preventDefault()}>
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
            {...(draft.energyUnit ? { unitSuffix: t(UNIT_KEY[draft.energyUnit]) } : {})}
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
        <TextField
          label={t('food.energy.description')}
          placeholder={t('food.energy.description.placeholder')}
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
            {...(problems.wholePortionConfirmed
              ? showAll
                ? { error: t(problems.wholePortionConfirmed) }
                : { hint: t('food.energy.confirmHint') }
              : {})}
          />
        </div>
        <div className="b5-energy__when">
          {props.DetailsSlot ? (
            <props.DetailsSlot
              accountId={accountId}
              online={online}
              value={details}
              onChange={(next) => {
                if (locked) return;
                setDirty(true);
                setTimeError(undefined);
                setDetails(next);
              }}
              readOnly={locked}
              timeError={timeError}
            />
          ) : null}
          <TextField
            label={t('food.form.date')}
            type="date"
            value={draft.journalDate}
            readOnly={locked}
            onChange={(journalDate) => update({ journalDate })}
            {...(showAll && problems.journalDate ? { error: t(problems.journalDate) } : {})}
          />
        </div>
        <SaveStatus state={cycle.state} />
        {/* A blocked press announces the problem; the field shows it, so this copy is not drawn twice. */}
        {notice ? (
          <p role="alert" className={first && notice === problems[first] ? 'visually-hidden' : 'field__error'}>
            {t(notice)}
          </p>
        ) : null}
        {/* With the field errors on show, the reason under the button would repeat one of them. */}
        <div className={showAll && first ? 'food__submit food__submit--errors' : 'food__submit'}>
          <Button
            variant={cycle.conflict ? 'secondary' : 'primary'}
            busy={cycle.state.kind === 'saving'}
            onPress={onSave}
            onBlockedPress={onBlocked}
            {...(blockedReason !== undefined ? { blockedReason } : {})}
          >
            {t(entry ? 'action.saveChanges' : 'food.form.save')}
          </Button>
        </div>
        {entry ? null : (
          <a
            className="link link--standalone b5-link"
            href={nav.href(`${nav.add({ date: dateOr(draft.journalDate, today) })}&fila=manual`)}
          >
            {t('food.add.label')}
          </a>
        )}
      </form>
      {dialogs}
    </div>
  );
}
