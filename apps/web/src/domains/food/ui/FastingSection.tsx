// Fasting section of SCR-011 (F-092; screens.md › SCR-011; D-478): start and end a fast, the elapsed time of the open
// fast, the duration of finished fasts in hours and minutes, and a correction of the start or end. Durations only: no
// target, protocol or advice. Owner-only.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { LOCALE, t, type MessageKey } from '@reps/i18n';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { Button, EmptyState, MenuButton, readFailureText, TextField, uniqueNames } from '../../../ui-kit/index.ts';
import { instantsAt, wallClock, type CivilDate, type IanaZone, type Instant } from '@reps/shared/time';
import { fastDuration, type Fast, type FastError } from '@reps/domain-food/model';
import { baseCommandMessage, type FoodContext } from './shared.ts';
import './food.css';

const HISTORY = 5;

function fastMessage(error: CommandError<FastError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'stale_revision':
      return 'conflict.title';
    case 'already_open':
      return 'food.fasting.alreadyOpen';
    case 'end_before_start':
      return 'food.fasting.endBeforeStart';
    case 'not_open':
      return 'food.fasting.notOpen';
    default:
      return 'error.generic';
  }
}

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
  const [invalid, setInvalid] = useState(false);
  const submit = () => {
    const startedAt = fromLocalInput(start, zone);
    const endedAt = fast.endedAt === null ? null : fromLocalInput(end, zone);
    if (!startedAt || (fast.endedAt !== null && !endedAt)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    props.onSave(startedAt, endedAt);
  };
  return (
    <div className="food__edit">
      <TextField label={t('food.fasting.startedAt')} type="datetime-local" value={start} onChange={setStart} />
      {fast.endedAt !== null ? (
        <TextField label={t('food.fasting.endedAt')} type="datetime-local" value={end} onChange={setEnd} />
      ) : null}
      {invalid || props.message ? (
        <p role="alert" className="field__error">
          {invalid ? t('food.fasting.invalidTime') : props.message}
        </p>
      ) : null}
      <div className="food__row">
        <Button variant="primary" onPress={submit}>
          {t('action.saveChanges')}
        </Button>
        <Button variant="secondary" onPress={props.onCancel}>
          {t('action.cancel')}
        </Button>
      </div>
    </div>
  );
}

export function FastingSection(props: FoodContext): ReactElement {
  const { data, accountId, zone, online, now: clock } = props;
  const nowInstant = clock;
  const [fasts, setFasts] = useState<Fast[] | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState<Instant>(nowInstant);
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<Fast | null>(null);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void data.getFasts().then((result) => {
      if (!live) return;
      if (result.ok) {
        setFasts(result.value);
        setFailed(null);
      } else setFailed({ error: result.error });
    });
    return () => {
      live = false;
    };
  }, [data, attempt]);

  // The elapsed time is computed on the device from the stored start (ADR-013); a minute is the display resolution.
  useEffect(() => {
    const timer = setInterval(() => setNow(nowInstant()), 30_000);
    return () => clearInterval(timer);
  }, [nowInstant]);

  const open = fasts?.find((f) => f.endedAt === null) ?? null;
  const finished = (fasts ?? []).filter((f) => f.endedAt !== null).slice(0, HISTORY);

  const guard = (): boolean => {
    setMessage(null);
    if (online) return true;
    setMessage(t('error.offlineWrite'));
    return false;
  };

  const start = async () => {
    if (!guard()) return;
    const input = { startedAt: nowInstant() };
    const started = await runWithPending(pendingKey(accountId, 'food_start_fast', 'new'), input, (operationId) =>
      props.data.startFast(input, { operationId, accountId }),
    );
    if (!started.ok) setMessage(t(fastMessage(started.error)));
    reload();
    setNow(nowInstant());
  };

  const end = async (fast: Fast) => {
    if (!guard()) return;
    const input = { fastId: fast.id, endedAt: nowInstant() };
    const ended = await runWithPending(pendingKey(accountId, 'food_end_fast', fast.id), input, (operationId) =>
      props.data.endFast(input, { operationId, accountId }),
    );
    if (!ended.ok) setMessage(t(fastMessage(ended.error)));
    reload();
  };

  const revise = async (fast: Fast, startedAt: Instant, endedAt: Instant | null) => {
    if (!guard()) return;
    const input = { fastId: fast.id, baseRevision: fast.revision, startedAt, endedAt };
    const revised = await runWithPending(pendingKey(accountId, 'food_revise_fast', fast.id), input, (operationId) =>
      props.data.reviseFast(input, { operationId, accountId }),
    );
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

  return (
    <section className="food__section" aria-labelledby="food-fasting-title">
      <h2 id="food-fasting-title" className="food__section-title">
        {t('food.fasting.title')}
      </h2>
      {message && editing === null ? (
        <p role="alert" className="field__error">
          {message}
        </p>
      ) : null}
      {failed ? <p role="alert">{readFailureText(failed.error)}</p> : null}
      {fasts && open ? (
        <div className="food__row">
          <div>
            <p className="food__totals">{t('food.fasting.open', { time: whenText(open.startedAt, zone) })}</p>
            <p className="food__totals">{durationText(open, now)}</p>
          </div>
          <Button variant="primary" onPress={() => void end(open)}>
            {t('food.fasting.end')}
          </Button>
          {menu(open, t('food.fasting.open', { time: whenText(open.startedAt, zone) }))}
        </div>
      ) : null}
      {fasts && !open ? (
        <Button variant="primary" onPress={() => void start()}>
          {t('food.fasting.start')}
        </Button>
      ) : null}
      {editing ? (
        <EditForm
          key={editing.id + String(editing.revision)}
          fast={editing}
          zone={zone}
          message={message}
          onSave={(s, e) => void revise(editing, s, e)}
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
    </section>
  );
}
