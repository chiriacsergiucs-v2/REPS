// The reviewed mark on the native food day (Task 234, F-039; ADR-037; web: DayReviewToggle). The box shows only what the
// database read answers (C-FO-67), so a corrected day shows no mark; a change shows after the server confirms it.
import { foodDayReviews, isDayReviewed } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tDayReview } from '@reps/i18n/day-review';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, Checkbox, StatusBanner, useTheme } from '@reps/ui-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { commandMessage } from './shared.ts';

type Read = { kind: 'ready'; marked: boolean } | { kind: 'error' } | null;

/** The caller mounts it per account and day: state never carries to another date. */
export function DayReview({
  accountId,
  date,
  online,
  reloadKey,
}: {
  accountId: AccountId;
  date: CivilDate;
  online: boolean;
  /** Changes when the day is read again, so a lapsed mark goes away. */
  reloadKey: number;
}) {
  const theme = useTheme();
  const [read, setRead] = useState<Read>(null);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void foodDayReviews.getDayReview({ clientId: accountId, date }).then((found) => {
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
  }, [accountId, date, reloadKey, attempt]);

  const change = async (reviewed: boolean) => {
    if (inFlight.current) return;
    if (!online) {
      const refused = t('error.offlineWrite');
      // A repeat changes no state, so it is spoken here.
      if (message === refused) AccessibilityInfo.announceForAccessibility(refused);
      return setMessage(refused);
    }
    setMessage(null);
    inFlight.current = true;
    setBusy(true);
    // One key for both directions: the other intent gets a new id, a retry of the same one keeps it (ADR-010).
    const done = await runWithPending(
      pendingKey(accountId, 'food_day_review', date),
      { date, reviewed },
      (operationId) =>
        reviewed
          ? foodDayReviews.setDayReviewed({ date }, { operationId, accountId })
          : foodDayReviews.clearDayReview({ date }, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (done.ok) {
      AccessibilityInfo.announceForAccessibility(
        tDayReview(reviewed ? 'food.dayReview.saved' : 'food.dayReview.cleared'),
      );
    } else setMessage(t(commandMessage(done.error)));
    // The answer is that operation's result, not the state now: read again, also after an unconfirmed send.
    reload();
  };

  if (read === null) return null;
  if (read.kind === 'error') return <RetryBlock text={tDayReview('food.dayReview.readFailed')} onRetry={reload} />;
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <Checkbox
        label={tDayReview('food.dayReview.label')}
        checked={read.marked}
        disabled={busy}
        onChange={(v) => void change(v)}
      />
      <AppText variant="caption" color="muted">
        {tDayReview('food.dayReview.hint')}
      </AppText>
      {message ? <StatusBanner tone="error" message={message} /> : null}
    </View>
  );
}
