// Fasting section of SCR-011 (F-092; screens.md › SCR-011; D-478): start and end a fast, the elapsed time of the open
// fast, the duration of finished fasts in hours and minutes, and a correction of the start or end. Durations only: no
// target, protocol or advice. Owner-only.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { LOCALE, t } from '@reps/i18n';
import { hasPending, pendingKey, runWithPending } from '@reps/backend';
import {
  LoadingState,
  Button,
  EmptyState,
  MenuButton,
  TextField,
  uniqueNames,
  useFocusRefusal,
  useDiscardGuard,
  useFocusWhenLost,
  readFailureText,
  ReadError,
} from '../../../ui-kit/index.ts';
import { instantsAt, wallClock, type CivilDate, type IanaZone, type Instant } from '@reps/shared/time';
import { fastDuration, type Fast } from '@reps/domain-food/model';
import { type FoodContext } from './shared.ts';
import './food.css';
import { fastMessage } from '@reps/app-core/food';

const HISTORY = 5;

// P1-12: the input holds the clock reading of the first press, so it is kept until a definitive answer: a retry sends
// the same intent under the same operation id. Module state like the pending store, which says whether it still counts.
const keptInputs = new Map<string, unknown>();
const keptInput = <T,>(key: string, make: () => T): T => {
  if (!hasPending(key) || !keptInputs.has(key)) keptInputs.set(key, make());
  return keptInputs.get(key) as T;
};

/** "Durată: 16 h 5 min"; nothing when the end is before the start (the error stays a value, never a clamp). */
function durationText(fast: Fast, now: Instant): string | null {
  const d = fastDuration({ startedAt: fast.startedAt, endedAt: fast.endedAt, now });
  if (!d.ok) return null;
  return t('food.fasting.elapsed', { h: String(Math.floor(d.value.minutes / 60)), m: String(d.value.minutes % 60) });
}

const toLocalInput = (instant: Instant, zone: IanaZone): string => {
  const wall = wallClock(instant, zone);
  return `${wall.date}T${wall.time}`;
};
const fromLocalInput = (value: string, zone: IanaZone): Instant | null => {
  const [date, time] = value.split('T');
  if (!date || !time) return null;
  return instantsAt(date as CivilDate, time.slice(0, 5), zone)[0] ?? null;
};

function whenText(instant: Instant, zone: IanaZone): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(instant),
  );
}

function EditForm(props: {
  fast: Fast;
  zone: IanaZone;
  message: string | null;
  onSave(startedAt: Instant, endedAt: Instant | null): void;
  onCancel(): void;
}): ReactElement {
  const { fast, zone } = props;
  const [start, setStart] = useState(toLocalInput(fast.startedAt, zone));
  const [end, setEnd] = useState(fast.endedAt ? toLocalInput(fast.endedAt, zone) : '');
  const [invalid, setInvalid] = useState<{ start: boolean; end: boolean }>({ start: false, end: false });
  const [formBox, refused] = useFocusRefusal<HTMLDivElement>();
  const endBeforeStart = props.message === t('food.fasting.endBeforeStart');
  const endError = invalid.end ? t('food.fasting.invalidTime') : endBeforeStart ? props.message : null;
  const discard = useDiscardGuard(
    start !== toLocalInput(fast.startedAt, zone) || end !== (fast.endedAt ? toLocalInput(fast.endedAt, zone) : ''),
  );
  const submit = () => {
    // An untouched field keeps its stored instant: the input holds only minutes, and a repeated DST hour is ambiguous.
    const startedAt = start === toLocalInput(fast.startedAt, zone) ? fast.startedAt : fromLocalInput(start, zone);
    const endedAt =
      fast.endedAt === null
        ? null
        : end === toLocalInput(fast.endedAt, zone)
          ? fast.endedAt
          : fromLocalInput(end, zone);
    if (!startedAt || (fast.endedAt !== null && !endedAt)) {
      setInvalid({ start: !startedAt, end: fast.endedAt !== null && !endedAt });
      refused();
      return;
    }
    setInvalid({ start: false, end: false });
    props.onSave(startedAt, endedAt);
  };
  return (
    <div ref={formBox} className="food__edit">
      <TextField
        label={t('food.fasting.startedAt')}
        type="datetime-local"
        value={start}
        onChange={setStart}
        {...(invalid.start ? { error: t('food.fasting.invalidTime') } : {})}
      />
      {fast.endedAt !== null ? (
        <TextField
          label={t('food.fasting.endedAt')}
          type="datetime-local"
          value={end}
          onChange={setEnd}
          {...(endError ? { error: endError } : {})}
        />
      ) : null}
      {props.message && !endBeforeStart ? (
        <p role="alert" className="field__error">
          {props.message}
        </p>
      ) : null}
      <div className="food__row">
        <Button variant="secondary" onPress={submit}>
          {t('action.saveChanges')}
        </Button>
        <Button variant="secondary" onPress={props.onCancel}>
          {t('action.cancel')}
        </Button>
      </div>
      {discard}
    </div>
  );
}

/** `embedded` (the dashboard widget, ADR-053): the widget frame is the titled region, so no second one is drawn. */
export function FastingSection(props: FoodContext & { embedded?: boolean }): ReactElement {
  const { data, accountId, zone, online, now: clock } = props;
  const nowInstant = clock;
  const [fasts, setFasts] = useState<Fast[] | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState<Instant>(nowInstant);
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<Fast | null>(null);

  // One start or end at a time: a second press would read the clock again and send a second command.
  const inFlight = useRef(false);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void data.getFasts().then((result) => {
      if (!live) return;
      if (result.ok) {
        // A start whose answer was lost but which is stored is settled: the next start is a new one.
        const startKey = pendingKey(accountId, 'food_start_fast', 'new');
        const sent = keptInputs.get(startKey) as { startedAt: Instant } | undefined;
        if (sent && result.value.some((f) => Date.parse(f.startedAt) === Date.parse(sent.startedAt))) {
          keptInputs.delete(startKey);
        }
        setFasts(result.value);
        setFailed(null);
      } else setFailed({ error: result.error });
    });
    return () => {
      live = false;
    };
  }, [data, accountId, attempt]);

  // The elapsed time is computed on the device from the stored start (ADR-013); a minute is the display resolution.
  useEffect(() => {
    const timer = setInterval(() => setNow(nowInstant()), 30_000);
    return () => clearInterval(timer);
  }, [nowInstant]);

  const open = fasts?.find((f) => f.endedAt === null) ?? null;
  // The form shows the last read of the edited fast, so a stale revision is replaced after a reload.
  const edited = editing ? (fasts?.find((f) => f.id === editing.id) ?? editing) : null;
  const finished = (fasts ?? []).filter((f) => f.endedAt !== null).slice(0, HISTORY);

  // Start, end and the edit form swap controls under the focus: the section heading takes it.
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusWhenLost(fasts ? `${open?.id ?? ''}|${editing?.id ?? ''}` : null, () => heading.current);

  const guard = (): boolean => {
    setMessage(null);
    if (online) return true;
    setMessage(t('error.offlineWrite'));
    return false;
  };

  const start = async () => {
    if (inFlight.current || !guard()) return;
    inFlight.current = true;
    const key = pendingKey(accountId, 'food_start_fast', 'new');
    const input = keptInput(key, () => ({ startedAt: nowInstant() }));
    const started = await runWithPending(key, input, (operationId) =>
      props.data.startFast(input, { operationId, accountId }),
    );
    inFlight.current = false;
    if (!started.ok) setMessage(t(fastMessage(started.error)));
    reload();
    setNow(nowInstant());
  };

  const end = async (fast: Fast) => {
    if (inFlight.current || !guard()) return;
    inFlight.current = true;
    const key = pendingKey(accountId, 'food_end_fast', fast.id);
    const input = keptInput(key, () => ({ fastId: fast.id, endedAt: nowInstant() }));
    const ended = await runWithPending(key, input, (operationId) =>
      props.data.endFast(input, { operationId, accountId }),
    );
    inFlight.current = false;
    if (!ended.ok) setMessage(t(fastMessage(ended.error)));
    reload();
  };

  const revise = async (fast: Fast, startedAt: Instant, endedAt: Instant | null) => {
    if (inFlight.current || !guard()) return;
    inFlight.current = true;
    const input = { fastId: fast.id, baseRevision: fast.revision, startedAt, endedAt };
    const revised = await runWithPending(pendingKey(accountId, 'food_revise_fast', fast.id), input, (operationId) =>
      props.data.reviseFast(input, { operationId, accountId }),
    );
    inFlight.current = false;
    if (!revised.ok) {
      setMessage(t(fastMessage(revised.error)));
      if (revised.error.kind === 'stale_revision') reload();
      return;
    }
    setEditing(null);
    reload();
  };

  const rowText = (fast: Fast): string =>
    t('food.fasting.row', {
      start: whenText(fast.startedAt, zone),
      end: whenText(fast.endedAt as Instant, zone),
      duration: durationText(fast, now) ?? '',
    });
  const finishedNames = uniqueNames(finished.map(rowText));

  const menu = (fast: Fast, item: string) => (
    <MenuButton
      label={t('a11y.itemAction', { action: t('food.fasting.menu'), item })}
      items={[{ label: t('food.fasting.edit'), onSelect: () => setEditing(fast) }]}
    />
  );

  const Frame = props.embedded ? 'div' : 'section';
  const Title = props.embedded ? 'h3' : 'h2';
  return (
    <Frame className="food__section" {...(props.embedded ? {} : { 'aria-labelledby': 'food-fasting-title' })}>
      <Title
        ref={heading}
        id="food-fasting-title"
        tabIndex={-1}
        className={props.embedded ? 'visually-hidden' : 'food__section-title'}
      >
        {t('food.fasting.title')}
      </Title>
      {message && editing === null ? (
        <p role="alert" className="field__error">
          {message}
        </p>
      ) : null}
      {fasts === null && !failed ? <LoadingState rows={2} /> : null}
      {failed ? (
        <ReadError
          text={readFailureText(failed.error)}
          onRetry={() => {
            setFailed(null);
            reload();
          }}
        />
      ) : null}
      {fasts && open ? (
        <div className="food__row">
          <div>
            <p className="food__totals">{t('food.fasting.open', { time: whenText(open.startedAt, zone) })}</p>
            <p className="food__totals">{durationText(open, now)}</p>
          </div>
          <Button variant="secondary" onPress={() => void end(open)}>
            {t('food.fasting.end')}
          </Button>
          {menu(open, t('food.fasting.open', { time: whenText(open.startedAt, zone) }))}
        </div>
      ) : null}
      {fasts && !open ? (
        <Button variant="secondary" onPress={() => void start()}>
          {t('food.fasting.start')}
        </Button>
      ) : null}
      {edited ? (
        <EditForm
          key={edited.id + String(edited.revision)}
          fast={edited}
          zone={zone}
          message={message}
          onSave={(s, e) => void revise(edited, s, e)}
          onCancel={() => {
            setEditing(null);
            setMessage(null);
          }}
        />
      ) : null}
      {fasts && fasts.length === 0 ? <EmptyState text={t('food.fasting.empty')} /> : null}
      {finished.length > 0 ? (
        <ul className="food__list">
          {finished.map((fast, index) => (
            <li key={fast.id} className="food__entry">
              <span className="food__entry-text">{rowText(fast)}</span>
              {menu(fast, finishedNames[index] ?? '')}
            </li>
          ))}
        </ul>
      ) : null}
    </Frame>
  );
}
