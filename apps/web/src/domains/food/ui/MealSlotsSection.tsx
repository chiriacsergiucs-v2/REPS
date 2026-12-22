// Meal names on the day view (Task 231, F-124; ADR-036): the owner's slot labels and the form that renames them. It
// adds, removes and reassigns nothing. The first visit asks the save command for the set, which seeds it. Saving sends
// the whole set once at the revision it was read with; a second press while one is in flight does nothing and a retry
// after an unconfirmed answer reuses the held operation id (ADR-010). Passed to the day view only when F-124 is on.
import { useEffect, useId, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tMeals } from '@reps/i18n/w1food';
import { pendingKey, runWithPending } from '@reps/backend';
import type { FoodMealSlots, MealSlot } from '@reps/domain-food';
import { Button, readFailureText, TextField } from '../../../ui-kit/index.ts';
import { baseCommandMessage, type FoodContext } from './shared.ts';

export interface MealSlotsSectionProps extends FoodContext {
  mealSlots: FoodMealSlots;
  /** Tells the day view the current slots, so each entry can show its label. */
  onSlots(slots: ReadonlyArray<MealSlot>): void;
}

type Load = { kind: 'loading' } | { kind: 'ready'; slots: MealSlot[] } | { kind: 'error'; error: { kind: string } };

export function MealSlotsSection(props: MealSlotsSectionProps): ReactElement | null {
  const { mealSlots, accountId, online, onSlots } = props;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [fieldError, setFieldError] = useState<{ index: number; text: string } | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const titleId = useId();
  const opener = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);

  // Closing the form returns focus to the button that opened it.
  useEffect(() => {
    if (draft !== null || !restoreFocus.current) return;
    restoreFocus.current = false;
    opener.current?.querySelector('button')?.focus();
  }, [draft]);

  // A read that failed offline runs again when the connection is back.
  const failedOffline = load.kind === 'error' && load.error.kind === 'offline';
  const [wasOnline, setWasOnline] = useState(online);
  if (wasOnline !== online) {
    setWasOnline(online);
    if (online && failedOffline) setAttempt(attempt + 1);
  }

  useEffect(() => {
    let live = true;
    const read = async (): Promise<void> => {
      const listed = await mealSlots.listMealSlots({ accountId });
      let next: Load = listed.ok ? { kind: 'ready', slots: listed.value } : { kind: 'error', error: listed.error };
      if (listed.ok && listed.value.length === 0) {
        const seeded = await runWithPending(
          pendingKey(accountId, 'food_save_meal_slots', accountId, 'seed'),
          {},
          (operationId) => mealSlots.saveMealSlots({}, { operationId, accountId }),
        );
        next = seeded.ok ? { kind: 'ready', slots: seeded.value.slots } : { kind: 'error', error: seeded.error };
      }
      if (!live) return;
      setLoad(next);
      if (next.kind === 'ready') onSlots(next.slots);
    };
    void read();
    return () => {
      live = false;
    };
  }, [mealSlots, accountId, attempt, onSlots]);

  // Offline the day view already says what it can show; nothing is added here.
  if (load.kind === 'loading' || (load.kind === 'error' && load.error.kind === 'offline')) return null;
  if (load.kind === 'error') {
    const base = baseCommandMessage(load.error);
    return (
      <div>
        <p role="alert">{base ? t(base) : readFailureText(load.error)}</p>
        <Button variant="secondary" onPress={() => setAttempt((n) => n + 1)}>
          {t('action.retry')}
        </Button>
      </div>
    );
  }
  const { slots } = load;

  const close = () => {
    restoreFocus.current = true;
    setDraft(null);
    setFieldError(null);
  };
  const show = (next: MealSlot[]) => {
    setLoad({ kind: 'ready', slots: next });
    onSlots(next);
  };

  const save = async (): Promise<void> => {
    if (!draft || inFlight.current) return;
    setFieldError(null);
    setMessage(null);
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    inFlight.current = true;
    setBusy(true);
    const input = {
      slots: slots.map((slot, i) => ({ id: slot.id, label: draft[i] ?? slot.label })),
      baseRevision: slots[0]?.revision ?? 0,
    };
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_meal_slots', accountId, 'rename'),
      input,
      (operationId) => mealSlots.saveMealSlots(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (done.ok) {
      show(done.value.slots);
      close();
      return setMessage({ tone: 'ok', text: tMeals('food.meals.renameSaved') });
    }
    const error = done.error;
    if (error.kind === 'invalid' && 'index' in error && error.index !== undefined) {
      const key = error.code === 'too_long' ? 'food.meals.renameTooLong' : 'food.meals.renameRequired';
      setMessage({ tone: 'error', text: tMeals(key) });
      return setFieldError({ index: error.index - 1, text: tMeals(key) });
    }
    if (error.kind === 'stale_revision') {
      show(error.current);
      setDraft(error.current.map((slot) => slot.label));
      return setMessage({ tone: 'error', text: tMeals('food.meals.renameStale') });
    }
    setMessage({ tone: 'error', text: t(baseCommandMessage(error) ?? 'error.generic') });
  };

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>{tMeals('food.meals.renameHeading')}</h2>
      <p>{slots.map((slot) => slot.label).join(' · ')}</p>
      {draft ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {slots.map((slot, i) => (
            <TextField
              key={slot.id}
              label={tMeals('food.meals.renameField', { n: String(i + 1) })}
              value={draft[i] ?? ''}
              onChange={(value) => setDraft(draft.map((old, j) => (j === i ? value : old)))}
              {...(fieldError?.index === i ? { error: fieldError.text } : {})}
            />
          ))}
          <div className="food__row">
            <Button variant="primary" type="submit" busy={busy}>
              {tMeals('food.meals.renameSave')}
            </Button>
            <Button
              variant="secondary"
              onPress={() => {
                if (!inFlight.current) close();
              }}
            >
              {t('action.cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <div ref={opener}>
          <Button
            variant="secondary"
            onPress={() => {
              setMessage(null);
              setDraft(slots.map((slot) => slot.label));
            }}
          >
            {tMeals('food.meals.rename')}
          </Button>
        </div>
      )}
      {/* Both regions stay mounted so a new message is announced. */}
      <p role="status">{message?.tone === 'ok' ? message.text : ''}</p>
      <p role="alert" className="field__error">
        {message?.tone === 'error' ? message.text : ''}
      </p>
    </section>
  );
}
