// SCR-068 Routine items (Task 197, PT-258; PF-114): the small editor for the meals the suggestions card offers. A
// routine item is the label values of a food entry, the portion and the weekdays it is due on; nothing is preselected
// (D-301): the energy, its unit, the basis and the portion are typed or chosen by the athlete. Create and replace go
// through `foodRoutineItems.saveRoutineItem` (C-FO-52) with the held operation id, so a retry writes once (ADR-010);
// the server checks the values and a bad one comes back typed. Mounted only with F-031 Scheduled food suggestions.
// No delete (an item is switched off with "active"), no push or email. Texts through t().
import { EMPTY_ROUTINE, routineForm, routineMessage, type RoutineForm as Form } from '@reps/app-core/food-forms';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import { validateRoutineItem, type RoutineItem, type RoutineItemProblems, type Weekday } from '@reps/domain-food/model';
import type { FoodRoutineItems, FoodSuggestions } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import {
  afterDialogClosed,
  Button,
  Checkbox,
  ChoiceGroup,
  DiscardConfirm,
  EmptyState,
  LoadingState,
  readFailureText,
  TextField,
  useFocusRefusal,
  useFocusWhenLost,
  useLeaveGuard,
  ReadError,
} from '../../../ui-kit/index.ts';
import { BASIS_KEY, UNIT_KEY, WEEKDAY_KEY, type FoodContext, UNITS, BASES } from './shared.ts';
import './food.css';

export interface RoutineScreenProps extends FoodContext {
  routineItems: FoodRoutineItems;
  suggestions: FoodSuggestions;
  /** The item the editor opens on (from "Editează" on the card), if any. */
  itemId: Uuid | null;
}

const WEEKDAYS: ReadonlyArray<Weekday> = [1, 2, 3, 4, 5, 6, 7];

/** The form as one comparable value (the weekdays are a set). */
const snapshot = (form: Form): string => JSON.stringify({ ...form, days: [...form.days].sort() });

type Load =
  { kind: 'loading' } | { kind: 'ready'; items: RoutineItem[] } | { kind: 'error'; error: { readonly kind: string } };

export function RoutineScreen(props: RoutineScreenProps): ReactElement {
  const { routineItems, suggestions, accountId, today, online } = props;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState<Form | null>(null);
  // The form as it was opened, to tell an untouched one from unsaved input.
  const [opening, setOpening] = useState<Form | null>(null);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const openForm = useCallback((next: Form) => {
    setOpening(next);
    setForm(next);
  }, []);
  const release = useLeaveGuard(form !== null && opening !== null && snapshot(form) !== snapshot(opening), (proceed) =>
    setLeaving(() => proceed),
  );
  const [errors, setErrors] = useState<RoutineItemProblems>({});
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const opened = useRef(false);
  const [formBox, refused] = useFocusRefusal<HTMLElement>();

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
        openForm(routineForm(wanted));
      }
    });
    return () => {
      live = false;
    };
  }, [suggestions, accountId, today, attempt, props.itemId, openForm]);

  // The list and the form take each other's place: the heading of the shown one takes focus.
  const screen = useRef<HTMLDivElement>(null);
  useFocusWhenLost(form === null, () => screen.current?.querySelector<HTMLElement>('h2'));

  // A stale revision: the list is read again and the open form takes the new revision; the typed values stay.
  const refresh = async (itemId: Uuid | undefined): Promise<void> => {
    const result = await suggestions.getRoutineSources({ date: today, accountId });
    if (!result.ok) return;
    setLoad({ kind: 'ready', items: result.value.items });
    const revision = result.value.items.find((i) => i.id === itemId)?.revision;
    if (revision === undefined) return;
    const revised = (f: Form | null): Form | null => (f && f.itemId === itemId ? { ...f, revision } : f);
    setForm(revised);
    setOpening(revised);
  };

  const save = async (): Promise<void> => {
    if (!form || inFlight.current) return;
    const checked = validateRoutineItem(form);
    setErrors(checked.ok ? {} : checked.error);
    if (!checked.ok) return refused();
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const input = {
      ...(form.itemId ? { itemId: form.itemId } : {}),
      ...(form.revision === undefined ? {} : { baseRevision: form.revision }),
      ...(form.name.trim() === '' ? {} : { foodName: form.name.trim() }),
      ...checked.value,
      preparationState: 'not_stated' as const,
      active: form.active,
    };
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_routine_item', form.itemId ?? 'new'),
      input,
      (operationId) => routineItems.saveRoutineItem(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      setMessage({ tone: 'error', text: t(routineMessage(done.error)) });
      if (done.error.kind === 'stale_revision') await refresh(form.itemId);
      return;
    }
    setForm(null);
    setAttempt((n) => n + 1);
  };

  const days = (item: RoutineItem): string => item.weekdays.map((d) => t(WEEKDAY_KEY[d])).join(', ');

  return (
    <div ref={screen} className="screen food food--routine">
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
          <h2 id="food-routine-list" tabIndex={-1}>
            {t('food.routine.title')}
          </h2>
          {load.kind === 'loading' ? <LoadingState rows={2} /> : null}
          {load.kind === 'error' ? (
            <ReadError text={readFailureText(load.error)} onRetry={() => setAttempt((n) => n + 1)} />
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
                    <Button variant="secondary" onPress={() => openForm(routineForm(item))}>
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
              openForm(EMPTY_ROUTINE);
            }}
          >
            {t('food.routine.add')}
          </Button>
        </section>
      ) : (
        <section ref={formBox} aria-labelledby="food-routine-form">
          <h2 id="food-routine-form" tabIndex={-1}>
            {t(form.itemId ? 'food.routine.editTitle' : 'food.routine.add')}
          </h2>
          <form
            noValidate
            style={{ display: 'contents' }}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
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
            <fieldset {...(errors.days ? { 'aria-invalid': true, 'aria-describedby': 'food-routine-days-error' } : {})}>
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
                <p id="food-routine-days-error" role="alert" className="field__error">
                  {t(errors.days)}
                </p>
              ) : null}
            </fieldset>
            <Checkbox
              label={t('food.routine.active')}
              checked={form.active}
              onChange={(active) => setForm({ ...form, active })}
            />
            <Button variant="primary" type="submit" busy={busy}>
              {t('action.save')}
            </Button>
            <Button variant="secondary" onPress={() => setForm(null)}>
              {t('food.form.discard')}
            </Button>
          </form>
        </section>
      )}
      <DiscardConfirm
        open={leaving !== null}
        onKeep={() => setLeaving(null)}
        onDiscard={() => {
          const proceed = leaving;
          setLeaving(null);
          if (proceed)
            afterDialogClosed(() => {
              release();
              proceed();
            });
        }}
      />
    </div>
  );
}
