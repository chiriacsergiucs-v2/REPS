// The owner's meals on the day view (Tasks 231, 1078, F-124; ADR-036) and the form that names, adds, moves and removes
// them. The first visit asks the save command for the set, which seeds it. Saving sends the whole set once at the
// revision it was read with, after a question when a saved meal is left out; a second press while one is in flight does
// nothing and a retry after an unconfirmed answer reuses the held operation id (ADR-010). Passed to the day view only
// when F-124 is on.
import { useEffect, useId, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tMeals } from '@reps/i18n/w1food';
import { pendingKey, runWithPending } from '@reps/backend';
import { readOrSeedMealSlots, type FoodMealSlots, type MealSlot } from '@reps/domain-food';
import {
  MAX_MEAL_SLOTS,
  mealDraft,
  mealRowProblem,
  mealSlotsInput,
  removedMeals,
  type MealDraft,
  type MealRow,
} from '@reps/domain-food/model';
import {
  Button,
  ConfirmDialog,
  readFailureText,
  TextField,
  ReadError,
  useFocusAfterRemoval,
  useFocusRefusal,
} from '../../../ui-kit/index.ts';
import { baseCommandMessage, type FoodContext } from './shared.ts';
import './food.css';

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
  const [draft, setDraft] = useState<MealDraft | null>(null);
  const [asking, setAsking] = useState(false);
  const [moved, setMoved] = useState('');
  const [fieldError, setFieldError] = useState<{ index: number; text: string } | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const titleId = useId();
  const opener = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const movedBy = useRef<HTMLElement | null>(null);
  const nextKey = useRef(0);
  const moves = useRef(0);
  const [list, refused] = useFocusRefusal<HTMLOListElement>();
  const watchRemoval = useFocusAfterRemoval();

  // Closing the form returns focus to the button that opened it.
  useEffect(() => {
    if (draft !== null || !restoreFocus.current) return;
    restoreFocus.current = false;
    opener.current?.querySelector('button')?.focus();
  }, [draft]);

  // A moved row can drop the focus of the button that moved it.
  useEffect(() => {
    movedBy.current?.focus();
    movedBy.current = null;
  });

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
      const found = await readOrSeedMealSlots(mealSlots, accountId);
      const next: Load = found.ok ? { kind: 'ready', slots: found.value } : { kind: 'error', error: found.error };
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
  if (load.kind === 'loading' || (load.kind === 'error' && (!online || load.error.kind === 'offline'))) return null;
  if (load.kind === 'error') {
    return <ReadError text={readFailureText(load.error)} onRetry={() => setAttempt((n) => n + 1)} />;
  }
  const { slots } = load;

  const close = () => {
    restoreFocus.current = true;
    setDraft(null);
    setFieldError(null);
    setMoved('');
  };
  const change = (rows: MealRow[]) => {
    if (!draft) return;
    setDraft({ ...draft, rows });
    setFieldError(null);
    setMessage(null);
    setMoved('');
  };
  const move = (from: number, to: number) => {
    if (!draft) return;
    const rows = [...draft.rows];
    rows.splice(to, 0, ...rows.splice(from, 1));
    movedBy.current = document.activeElement as HTMLElement | null;
    change(rows);
    const text = tMeals('food.meals.moved', { from: String(from + 1), to: String(to + 1), total: String(rows.length) });
    // Two moves can read the same; the trailing space on every other one makes the second be said too.
    moves.current += 1;
    setMoved(moves.current % 2 ? text : `${text}\u00a0`);
  };
  const refuse = (index: number, code: string) => {
    const text = tMeals(code === 'too_long' ? 'food.meals.renameTooLong' : 'food.meals.renameRequired');
    setMessage({ tone: 'error', text });
    setFieldError({ index, text });
    refused();
  };
  const show = (next: MealSlot[]) => {
    setLoad({ kind: 'ready', slots: next });
    onSlots(next);
  };

  const submit = (): void => {
    if (!draft || inFlight.current) return;
    setFieldError(null);
    setMessage(null);
    const problem = mealRowProblem(draft.rows);
    if (problem) return refuse(problem.index, problem.code);
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    if (removedMeals(draft).length > 0) return setAsking(true);
    void save(draft);
  };

  const save = async (sent: MealDraft): Promise<void> => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const input = mealSlotsInput(sent);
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
      return refuse(error.index - 1, error.code);
    }
    if (error.kind === 'stale_revision') {
      show(error.current);
      setDraft(mealDraft(error.current));
      return setMessage({ tone: 'error', text: tMeals('food.meals.renameStale') });
    }
    setMessage({ tone: 'error', text: t(baseCommandMessage(error) ?? 'error.generic') });
  };

  return (
    <section className="food__section" aria-labelledby={titleId}>
      <h2 id={titleId}>{tMeals('food.meals.renameHeading')}</h2>
      <p>{slots.map((slot) => slot.label).join(' · ')}</p>
      {draft ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <p>{tMeals('food.meals.orderHint')}</p>
          <ol ref={list} className="food__list food__steps">
            {draft.rows.map((row, i) => {
              const n = String(i + 1);
              const named = (action: string) => tMeals('food.meals.named', { action, n });
              return (
                <li key={row.key}>
                  <TextField
                    label={tMeals('food.meals.renameField', { n })}
                    value={row.label}
                    readOnly={busy}
                    autoFocus={row.id === undefined}
                    onChange={(label) => change(draft.rows.map((old) => (old === row ? { ...old, label } : old)))}
                    {...(fieldError?.index === i ? { error: fieldError.text } : {})}
                  />
                  <Button
                    variant="text"
                    accessibleName={named(tMeals('food.meals.moveUp'))}
                    locked={busy || i === 0}
                    onPress={() => move(i, i - 1)}
                  >
                    {tMeals('food.meals.moveUp')}
                  </Button>
                  <Button
                    variant="text"
                    accessibleName={named(tMeals('food.meals.moveDown'))}
                    locked={busy || i === draft.rows.length - 1}
                    onPress={() => move(i, i + 1)}
                  >
                    {tMeals('food.meals.moveDown')}
                  </Button>
                  {/* The set is never empty, so the last meal stays. */}
                  <Button
                    variant="text"
                    accessibleName={named(tMeals('food.meals.remove'))}
                    locked={busy || draft.rows.length === 1}
                    onPress={() => {
                      watchRemoval(document.activeElement?.closest('li') ?? null, () => addButton.current);
                      change(draft.rows.filter((old) => old !== row));
                    }}
                  >
                    {tMeals('food.meals.remove')}
                  </Button>
                </li>
              );
            })}
          </ol>
          <p role="status" className="visually-hidden">
            {moved}
          </p>
          <div className="btn-group">
            <Button
              buttonRef={addButton}
              variant="secondary"
              icon="plus"
              locked={busy}
              onPress={() =>
                draft.rows.length >= MAX_MEAL_SLOTS
                  ? setMessage({ tone: 'error', text: tMeals('food.meals.tooMany') })
                  : change([...draft.rows, { key: `new-${nextKey.current++}`, label: '' }])
              }
            >
              {tMeals('food.meals.add')}
            </Button>
            <Button variant="secondary" type="submit" busy={busy}>
              {tMeals('food.meals.renameSave')}
            </Button>
            <Button
              variant="secondary"
              onPress={() => {
                if (inFlight.current) return;
                close();
                setMessage(null);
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
              setDraft(mealDraft(slots));
            }}
          >
            {tMeals('food.meals.rename')}
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={asking}
        title={tMeals('food.meals.removeTitle', {
          names: draft
            ? removedMeals(draft)
                .map((slot) => `„${slot.label}”`)
                .join(', ')
            : '',
        })}
        body={tMeals('food.meals.removeBody')}
        confirmLabel={tMeals('food.meals.removeConfirm')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setAsking(false);
          if (draft) void save(draft);
        }}
        onCancel={() => setAsking(false)}
      />
      {/* Both regions stay mounted so a new message is announced. */}
      <p role="status">{message?.tone === 'ok' ? message.text : ''}</p>
      <p role="alert" className="field__error">
        {message?.tone === 'error' ? message.text : ''}
      </p>
    </section>
  );
}
