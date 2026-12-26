// SCR-066 Saved meals (Task 149, PT-210; PF-005): the picker logs a saved meal to a chosen day and shows that day's
// total read again; the save part turns the entries the athlete ticks on a day into one saved meal. A saved meal is a
// reusable template of foods and portions (Question 100); the register's meal group stays only the diary slot, which the
// repository has no field for, so the entries of a day are the unit that is chosen. Writes go through the adapter with the
// held operation id (ADR-010): a second press while one is in flight does nothing, and a retry after an unconfirmed
// answer reuses the id, so the lines are written once. Energy-only entries have no label basis and are not offered
// (BR-002). No sharing, no editing of lines, no delete (no command exists for it). Texts through t().
import { useEffect, useId, useRef, useState, type ComponentType, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import type { Uuid } from '@reps/shared/ids';
import { savedMealLineFromEntry, savedMealTotals, type FoodEntry, type SavedMeal } from '@reps/domain-food/model';
import type { FoodDay } from '@reps/domain-food/data';
import type { FoodSavedMeals } from '@reps/domain-food';
import {
  Button,
  Checkbox,
  EmptyState,
  LoadingState,
  readFailureText,
  TextField,
  useDiscardGuard,
  useFocusRefusal,
} from '../../../ui-kit/index.ts';
import { DayTotalsLines } from './FoodDayScreen.tsx';
import { baseCommandMessage, energyText, entriesText, entryName, portionText, type FoodContext } from './shared.ts';
import './food.css';

export interface SavedMealScreenProps extends FoodContext {
  savedMeals: FoodSavedMeals;
  /** The day the screen opens on (the day view's action passes its own date). */
  date: CivilDate;
}

/** The "Save as meal" action of the day view (passed to FoodDayScreen only when the feature is enabled). */
export const SaveMealLink: ComponentType<FoodContext & { date: CivilDate }> = ({ nav, date }) => (
  <a className="link link--standalone" href={nav.href(nav.meals(date))}>
    {t('food.savedMeal.saveAction')}
  </a>
);

function failMessage(error: CommandError<{ kind: string }>, fallback: MessageKey): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'not_found':
      return 'food.detail.missing';
    default:
      return fallback;
  }
}

type Meals =
  { kind: 'loading' } | { kind: 'ready'; meals: SavedMeal[] } | { kind: 'error'; error: { readonly kind: string } };

export function SavedMealScreen(props: SavedMealScreenProps): ReactElement {
  const { data, savedMeals, accountId, zone, online } = props;
  const [meals, setMeals] = useState<Meals>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [logDate, setLogDate] = useState<string>(props.date);
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [dayAfterLog, setDayAfterLog] = useState<FoodDay | null>(null);
  const inFlight = useRef(new Set<string>());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dateError, setDateError] = useState(false);
  const [logBox, logRefused] = useFocusRefusal<HTMLElement>();

  useEffect(() => {
    document.title = `${t('food.savedMeal.title')} · ${t('shell.wordmark')}`;
  }, []);

  useEffect(() => {
    let live = true;
    void savedMeals.listSavedMeals({ accountId }).then((result) => {
      if (live) setMeals(result.ok ? { kind: 'ready', meals: result.value } : { kind: 'error', error: result.error });
    });
    return () => {
      live = false;
    };
  }, [savedMeals, accountId, attempt]);

  const log = async (meal: SavedMeal): Promise<void> => {
    const parsed = parseCivilDate(logDate);
    if (!parsed.ok) {
      setDateError(true);
      setStatus(null);
      return logRefused();
    }
    if (!online) return setStatus({ tone: 'error', text: t('error.offlineWrite') });
    if (inFlight.current.has(meal.id)) return; // a double tap never sends a second command
    inFlight.current.add(meal.id);
    setBusyId(meal.id);
    setStatus(null);
    const input = { mealId: meal.id, journalDate: parsed.value, entryZone: zone };
    const done = await runWithPending(
      pendingKey(accountId, 'food_log_saved_meal', meal.id, parsed.value),
      input,
      (operationId) => savedMeals.logSavedMeal(input, { operationId, accountId }),
    );
    inFlight.current.delete(meal.id);
    setBusyId(null);
    if (!done.ok) return setStatus({ tone: 'error', text: t(failMessage(done.error, 'error.generic')) });
    setStatus({
      tone: 'ok',
      text: t('food.savedMeal.logged', { name: meal.name }),
    });
    const day = await data.getFoodDay({ date: parsed.value, accountId });
    setDayAfterLog(day.ok ? day.value : null);
  };

  return (
    <div className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {t('food.savedMeal.title')}
      </h1>
      <section ref={logBox} aria-label={t('food.savedMeal.title')}>
        <TextField
          type="date"
          label={t('food.savedMeal.logTo')}
          value={logDate}
          onChange={(next) => {
            setLogDate(next);
            setDateError(false);
            setDayAfterLog(null); // the total shown belongs to the day it was logged to
          }}
          {...(dateError ? { error: t('food.dateNeeded') } : {})}
        />
        {status ? (
          <p
            role={status.tone === 'error' ? 'alert' : 'status'}
            className={status.tone === 'error' ? 'field__error' : undefined}
          >
            {status.text}
          </p>
        ) : null}
        {dayAfterLog ? <DayTotalsLines totals={dayAfterLog.totals} /> : null}
        {meals.kind === 'loading' ? <LoadingState rows={2} /> : null}
        {meals.kind === 'error' ? (
          <div>
            <p role="alert">{readFailureText(meals.error)}</p>
            <Button variant="secondary" onPress={() => setAttempt((n) => n + 1)}>
              {t('action.retry')}
            </Button>
          </div>
        ) : null}
        {meals.kind === 'ready' && meals.meals.length === 0 ? <EmptyState text={t('food.savedMeal.empty')} /> : null}
        {meals.kind === 'ready' && meals.meals.length > 0 ? (
          <ul className="food__list">
            {meals.meals.map((meal) => (
              <li key={meal.id} className="food__entry">
                <span className="food__entry-text">{meal.name}</span>
                <span className="food__meta">{entriesText(meal.lines.length)}</span>
                {savedMealTotals(meal.lines).map((total) => (
                  <span key={total.unit} className="food__meta">
                    {energyText(total.totalUnrounded, total.unit)}
                  </span>
                ))}
                <Button variant="secondary" busy={busyId === meal.id} onPress={() => void log(meal)}>
                  {t('food.savedMeal.log', { name: meal.name })}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      <SaveSection {...props} onSaved={() => setAttempt((n) => n + 1)} />
    </div>
  );
}

function SaveSection(props: SavedMealScreenProps & { onSaved(): void }): ReactElement {
  const { data, savedMeals, accountId, online, onSaved } = props;
  const [date, setDate] = useState<string>(props.date);
  const [entries, setEntries] = useState<FoodEntry[] | null>(null);
  const [readError, setReadError] = useState<{ readonly kind: string } | null>(null);
  const [reads, setReads] = useState(0);
  const [picked, setPicked] = useState<ReadonlySet<Uuid>>(new Set());
  const [name, setName] = useState('');
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [refusedField, setRefusedField] = useState<'name' | 'lines' | null>(null);
  const [saveBox, refused] = useFocusRefusal<HTMLElement>();
  const messageId = useId();
  const discard = useDiscardGuard(name !== '' || picked.size > 0);

  useEffect(() => {
    const parsed = parseCivilDate(date);
    if (!parsed.ok) return;
    let live = true;
    void data.getFoodDay({ date: parsed.value, accountId }).then((day) => {
      if (!live) return;
      if (day.ok) setEntries(day.value.entries);
      else setReadError(day.error);
    });
    return () => {
      live = false;
    };
  }, [data, accountId, date, reads]);

  // The list of the day before is not this day's: it goes while the next read runs.
  const forget = () => {
    setEntries(null);
    setReadError(null);
    setPicked(new Set());
  };

  const saveable = (entries ?? []).filter((entry) => savedMealLineFromEntry(entry) !== null);

  const save = async (): Promise<void> => {
    if (inFlight.current) return;
    const lines = saveable.filter((e) => picked.has(e.id)).map((e) => savedMealLineFromEntry(e));
    const valid = lines.flatMap((line) => (line ? [line] : []));
    setRefusedField(null);
    if (name.trim() === '') {
      setRefusedField('name');
      setMessage(null);
      return refused();
    }
    if (valid.length === 0) {
      setRefusedField('lines');
      setMessage({ tone: 'error', text: t('food.savedMeal.linesRequired') });
      return refused();
    }
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const input = { name: name.trim(), lines: valid };
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_saved_meal', 'new', date),
      input,
      (operationId) => savedMeals.saveSavedMeal(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) return setMessage({ tone: 'error', text: t(failMessage(done.error, 'error.generic')) });
    setMessage({ tone: 'ok', text: t('food.savedMeal.saved') });
    setName('');
    setPicked(new Set());
    onSaved();
  };

  return (
    <section ref={saveBox} aria-labelledby="saved-meals-save">
      <h2 id="saved-meals-save">{t('food.savedMeal.saveAction')}</h2>
      <form
        noValidate
        style={{ display: 'contents' }}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <TextField
          type="date"
          label={t('food.savedMeal.pickEntries')}
          value={date}
          onChange={(next) => {
            setDate(next);
            // A date that is not one reads nothing, so the list shown stays.
            if (next !== date && parseCivilDate(next).ok) forget();
          }}
        />
        {entries === null && !readError ? <LoadingState rows={2} /> : null}
        {readError ? (
          <div>
            <p role="alert">{readFailureText(readError)}</p>
            <Button
              variant="secondary"
              onPress={() => {
                forget();
                setReads((n) => n + 1);
              }}
            >
              {t('action.retry')}
            </Button>
          </div>
        ) : null}
        {entries !== null && saveable.length === 0 ? <EmptyState text={t('food.day.empty')} /> : null}
        {saveable.length > 0 ? (
          <fieldset
            style={{ display: 'contents' }}
            aria-label={t('food.savedMeal.pickEntries')}
            {...(refusedField === 'lines' ? { 'aria-invalid': true, 'aria-describedby': messageId } : {})}
          >
            <ul className="food__list">
              {saveable.map((entry) => (
                <li key={entry.id} className="food__entry">
                  <Checkbox
                    label={[entryName(entry), portionText(entry), energyText(entry.energyValue, entry.energyUnit)]
                      .filter(Boolean)
                      .join(' · ')}
                    checked={picked.has(entry.id)}
                    onChange={(on) => {
                      setRefusedField(null);
                      setPicked((prev) => {
                        const next = new Set(prev);
                        if (on) next.add(entry.id);
                        else next.delete(entry.id);
                        return next;
                      });
                    }}
                  />
                </li>
              ))}
            </ul>
          </fieldset>
        ) : null}
        <TextField
          label={t('food.savedMeal.name')}
          value={name}
          onChange={(next) => {
            setName(next);
            setRefusedField(null);
          }}
          {...(refusedField === 'name' ? { error: t('food.savedMeal.nameRequired') } : {})}
        />
        {message ? (
          <p
            id={messageId}
            role={message.tone === 'error' ? 'alert' : 'status'}
            className={message.tone === 'error' ? 'field__error' : undefined}
          >
            {message.text}
          </p>
        ) : null}
        <Button variant="primary" type="submit" busy={busy}>
          {t('action.save')}
        </Button>
      </form>
      {discard}
    </section>
  );
}
