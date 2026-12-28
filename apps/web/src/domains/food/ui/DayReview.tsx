// The reviewed mark of a food day (Task 234, F-039; ADR-037): the client's checkbox on SCR-011 and the trainer's mark on
// SCR-045. The mark shown is only what the database read answers (C-FO-67), so a corrected day shows none, and a trainer
// without the nutrition grant gets none. A change shows after the server confirms it.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { t } from '@reps/i18n';
import { tDayReview } from '@reps/i18n/day-review';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import type { FoodDayReviews, FoodTrainerDayReviews } from '@reps/domain-food';
import { isDayReviewed } from '@reps/domain-food/model';
import { Checkbox, ReadError, StatusTag } from '../../../ui-kit/index.ts';
import { commandMessage } from './shared.ts';
import './food.css';

export interface DayReviewToggleProps {
  reviews: FoodDayReviews;
  accountId: AccountId;
  date: CivilDate;
  online: boolean;
  /** Changes when the day's entries were read again, so a lapsed mark goes away. */
  reloadKey: number;
}

type Read = { kind: 'ready'; marked: boolean } | { kind: 'error' } | null;

/** The caller mounts it per day: state never carries to another date. */
export function DayReviewToggle(props: DayReviewToggleProps): ReactElement | null {
  const { reviews, accountId, date, online, reloadKey } = props;
  const [read, setRead] = useState<Read>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const inFlight = useRef(false);
  const retried = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void reviews.getDayReview({ clientId: accountId, date }).then((found) => {
      if (!live) return;
      if (found.ok) {
        const marked = isDayReviewed(found.value, { clientId: accountId, journalDate: date });
        setRead({ kind: 'ready', marked });
      }
      // A mark that cannot be read is not shown; offline the day's own state says why.
      else setRead(found.error.kind === 'offline' ? null : { kind: 'error' });
    });
    return () => {
      live = false;
    };
  }, [reviews, accountId, date, reloadKey, attempt]);

  // "Încearcă din nou" leaves with the error: focus goes to the checkbox that replaced it.
  useEffect(() => {
    if (!retried.current || read?.kind !== 'ready') return;
    retried.current = false;
    box.current?.querySelector('input')?.focus();
  }, [read]);

  const change = async (reviewed: boolean) => {
    if (inFlight.current) return;
    setStatus('');
    setMessage(null);
    if (!online) {
      setMessage(t('error.offlineWrite'));
      return;
    }
    inFlight.current = true;
    setBusy(true);
    // One key for both directions: the other intent gets a new id, a retry of the same one keeps it (ADR-010).
    const done = await runWithPending(
      pendingKey(accountId, 'food_day_review', date),
      { date, reviewed },
      (operationId) =>
        reviewed
          ? reviews.setDayReviewed({ date }, { operationId, accountId })
          : reviews.clearDayReview({ date }, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (done.ok) setStatus(tDayReview(reviewed ? 'food.dayReview.saved' : 'food.dayReview.cleared'));
    else setMessage(t(commandMessage(done.error)));
    // The answer is that operation's result, not the state now: read again, also after an unconfirmed send.
    reload();
  };

  if (read === null) return null;
  if (read.kind === 'error') {
    return (
      <ReadError
        text={tDayReview('food.dayReview.readFailed')}
        onRetry={() => {
          retried.current = true;
          reload();
        }}
      />
    );
  }
  return (
    <div ref={box}>
      <Checkbox
        label={tDayReview('food.dayReview.label')}
        hint={tDayReview('food.dayReview.hint')}
        checked={read.marked}
        locked={busy}
        onChange={(v) => void change(v)}
      />
      {message ? (
        <p role="alert" className="field__error">
          {message}
        </p>
      ) : null}
      <p role="status">{status}</p>
    </div>
  );
}

/** SCR-045: the client's mark, read only. The caller mounts it per client and date, only while nutrition is shared. */
export function ClientDayReviewMark(props: {
  reviews: FoodTrainerDayReviews;
  clientId: AccountId;
  date: CivilDate;
}): ReactElement | null {
  const { reviews, clientId, date } = props;
  const [read, setRead] = useState<Read>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void reviews.getClientDayReview({ clientId, date }).then((found) => {
      if (!live) return;
      if (found.ok) setRead({ kind: 'ready', marked: isDayReviewed(found.value, { clientId, journalDate: date }) });
      else setRead(found.error.kind === 'offline' ? null : { kind: 'error' });
    });
    return () => {
      live = false;
    };
  }, [reviews, clientId, date, attempt]);

  if (read?.kind === 'error') {
    return <ReadError text={tDayReview('food.dayReview.readFailed')} onRetry={() => setAttempt((n) => n + 1)} />;
  }
  return read?.marked ? <StatusTag tone="neutral" text={tDayReview('food.dayReview.client')} /> : null;
}
