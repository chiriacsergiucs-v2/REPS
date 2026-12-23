// SCR-068 Routine items (Task 197, PT-258; PF-114): the small editor for the meals the suggestions card offers. A
// routine item is the label values of a food entry, the portion and the weekdays it is due on; nothing is preselected
// (D-301): the energy, its unit, the basis and the portion are typed or chosen by the athlete. Create and replace go
// through `foodRoutineItems.saveRoutineItem` (C-FO-52) with the held operation id, so a retry writes once (ADR-010);
// the server checks the values and a bad one comes back typed. Mounted only with F-031 Scheduled food suggestions.
// No delete (an item is switched off with "active"), no push or email. Texts through t().
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { readDecimal, type Basis, type EnergyUnit, type RoutineItem, type Weekday } from '@reps/domain-food/model';
import type { FoodRoutineItems, FoodSuggestions, RoutineItemError } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import {
  Button,
  Checkbox,
  ChoiceGroup,
  EmptyState,
  LoadingState,
  readFailureText,
  TextField,
} from '../../../ui-kit/index.ts';
import {
  baseCommandMessage,
  BASIS_KEY,
  decimalText,
  UNIT_KEY,
  valueMessage,
  WEEKDAY_KEY,
  type FoodContext,
} from './shared.ts';
import './food.css';

export interface RoutineScreenProps extends FoodContext {
  routineItems: FoodRoutineItems;
  suggestions: FoodSuggestions;
  /** The item the editor opens on (from "Editează" on the card), if any. */
  itemId: Uuid | null;
}

const WEEKDAYS: ReadonlyArray<Weekday> = [1, 2, 3, 4, 5, 6, 7];
const BASES: ReadonlyArray<Basis> = ['per_100_g', 'per_100_ml', 'per_serving'];
const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];

type Form = {
  itemId?: Uuid;
  revision?: number;
  name: string;
  energy: string;
  unit: EnergyUnit | null;
  basis: Basis | null;
  portion: string;
  days: ReadonlySet<Weekday>;
  active: boolean;
};
const EMPTY: Form = { name: '', energy: '', unit: null, basis: null, portion: '', days: new Set(), active: true };

const fromItem = (item: RoutineItem): Form => ({
  itemId: item.id,
  ...(item.revision === undefined ? {} : { revision: item.revision }),
  name: item.foodName ?? '',
  energy: decimalText(item.labelEnergyValue),
  unit: item.energyUnit,
  basis: item.basis,
  portion: decimalText(item.portionQuantity),
  days: new Set(item.weekdays),
  active: item.active,
});

function failMessage(error: CommandError<RoutineItemError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'stale_revision':
      return 'conflict.title';
    default:
      return 'error.generic';
  }
}

type Load =
  { kind: 'loading' } | { kind: 'ready'; items: RoutineItem[] } | { kind: 'error'; error: { readonly kind: string } };

export function RoutineScreen(props: RoutineScreenProps): ReactElement {
  const { routineItems, suggestions, accountId, today, online } = props;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Partial<Record<'energy' | 'unit' | 'basis' | 'portion' | 'days', MessageKey>>>(
    {},
  );
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const opened = useRef(false);

  useEffect(() => {
    document.title = `${t('food.routine.title')} · ${t('shell.wordmark')}`;
  }, []);

  useEffect(() => {
    let live = true;
    void suggestions.getRoutineSources({ date: today, accountId }).then((result) => {
      if (!live) return;
      if (!result.ok) return setLoad({ kind: 'error', error: result.error });
      setLoad({ kind: 'ready', items: result.value.items });
      const wanted =
        props.itemId && !opened.current ? result.value.items.find((i) => i.id === props.itemId) : undefined;
      if (wanted) {
        opened.current = true;
        setForm(fromItem(wanted));
      }
    });
    return () => {
      live = false;
    };
  }, [suggestions, accountId, today, attempt, props.itemId]);

  const save = async (): Promise<void> => {
    if (!form || inFlight.current) return;
    const next: typeof errors = {};
    const energy = readDecimal(form.energy);
    const portion = readDecimal(form.portion);
    if (energy === null || Number(energy) < 0) next.energy = valueMessage(form.energy); // BR-001: not negative
    if (form.unit === null) next.unit = 'food.form.unitRequired';
    if (form.basis === null) next.basis = 'food.form.basisRequired';
    if (portion === null || Number(portion) <= 0) next.portion = 'food.form.portionPositive';
    if (form.days.size === 0) next.days = 'food.routine.needDay';
    setErrors(next);
    if (Object.keys(next).length > 0 || energy === null || portion === null || !form.unit || !form.basis) return;
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const input = {
      ...(form.itemId ? { itemId: form.itemId } : {}),
      ...(form.revision === undefined ? {} : { baseRevision: form.revision }),
      ...(form.name.trim() === '' ? {} : { foodName: form.name.trim() }),
      labelEnergyValue: energy,
      energyUnit: form.unit,
      basis: form.basis,
      preparationState: 'not_stated' as const,
      portionQuantity: portion,
      weekdays: [...form.days].sort(),
      active: form.active,
    };
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_routine_item', form.itemId ?? 'new'),
      input,
      (operationId) => routineItems.saveRoutineItem(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) return setMessage({ tone: 'error', text: t(failMessage(done.error)) });
    setForm(null);
    setAttempt((n) => n + 1);
  };

  const days = (item: RoutineItem): string => item.weekdays.map((d) => t(WEEKDAY_KEY[d])).join(', ');

  return (
    <div className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {t('food.routine.title')}
      </h1>
      {message ? (
        <p
          role={message.tone === 'error' ? 'alert' : 'status'}
          className={message.tone === 'error' ? 'field__error' : undefined}
        >
          {message.text}
        </p>
      ) : null}
      {form === null ? (
        <section aria-labelledby="food-routine-list">
          <h2 id="food-routine-list">{t('food.routine.title')}</h2>
          {load.kind === 'loading' ? <LoadingState rows={2} /> : null}
          {load.kind === 'error' ? (
            <div>
              <p role="alert">{readFailureText(load.error)}</p>
              <Button variant="secondary" onPress={() => setAttempt((n) => n + 1)}>
                {t('action.retry')}
              </Button>
            </div>
          ) : null}
          {load.kind === 'ready' && load.items.length === 0 ? <EmptyState text={t('food.routine.empty')} /> : null}
          {load.kind === 'ready' && load.items.length > 0 ? (
            <ul className="food__list">
              {load.items.map((item) => {
                const name = item.foodName ?? t('food.entry.unnamed');
                const summary = `${name} · ${days(item)}`;
                return (
                  <li key={item.id} className="food__entry">
                    <span className="food__entry-text">{summary}</span>
                    {item.active ? null : <span className="food__meta">{t('food.routine.inactive')}</span>}
                    <Button variant="secondary" onPress={() => setForm(fromItem(item))}>
                      {t('food.suggestions.edit', { name })}
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <Button
            variant="primary"
            onPress={() => {
              setErrors({});
              setForm(EMPTY);
            }}
          >
            {t('food.routine.add')}
          </Button>
        </section>
      ) : (
        <section aria-labelledby="food-routine-form">
          <h2 id="food-routine-form">{t('food.routine.add')}</h2>
          <TextField label={t('food.form.name')} value={form.name} onChange={(name) => setForm({ ...form, name })} />
          <TextField
            label={t('food.form.value')}
            inputMode="decimal"
            value={form.energy}
            onChange={(energy) => setForm({ ...form, energy })}
            {...(errors.energy ? { error: t(errors.energy) } : {})}
          />
          <ChoiceGroup
            legend={t('food.form.unit')}
            value={form.unit}
            options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
            onChange={(unit) => setForm({ ...form, unit })}
            {...(errors.unit ? { error: t(errors.unit) } : {})}
          />
          <ChoiceGroup
            legend={t('food.form.basis')}
            value={form.basis}
            options={BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
            onChange={(basis) => setForm({ ...form, basis })}
            {...(errors.basis ? { error: t(errors.basis) } : {})}
          />
          <TextField
            label={t('food.form.portion')}
            inputMode="decimal"
            value={form.portion}
            onChange={(portion) => setForm({ ...form, portion })}
            {...(errors.portion ? { error: t(errors.portion) } : {})}
          />
          <fieldset>
            <legend>{t('food.routine.weekdays')}</legend>
            {WEEKDAYS.map((day) => (
              <Checkbox
                key={day}
                label={t(WEEKDAY_KEY[day])}
                checked={form.days.has(day)}
                onChange={(on) => {
                  const days = new Set(form.days);
                  if (on) days.add(day);
                  else days.delete(day);
                  setForm({ ...form, days });
                }}
              />
            ))}
            {errors.days ? (
              <p role="alert" className="field__error">
                {t(errors.days)}
              </p>
            ) : null}
          </fieldset>
          <Checkbox
            label={t('food.routine.active')}
            checked={form.active}
            onChange={(active) => setForm({ ...form, active })}
          />
          <Button variant="primary" busy={busy} onPress={() => void save()}>
            {t('action.save')}
          </Button>
          <Button variant="secondary" onPress={() => setForm(null)}>
            {t('food.form.discard')}
          </Button>
        </section>
      )}
    </div>
  );
}
