// The reviewed mark on the native food day (Task 234, F-039; ADR-037; web: DayReviewToggle). The box shows only what the
// database read answers (C-FO-67), so a corrected day shows no mark; a change shows after the server confirms it.
import { loadDayReview, markDayReviewed, type DayReviewRead } from '@reps/app-core/day-review';
import { foodDayReviews } from '@reps/domain-food';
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
  const [read, setRead] = useState<DayReviewRead>(null);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    // Offline nothing is asked; reconnecting reads again.
    if (!online) return;
    return loadDayReview(foodDayReviews, accountId, date, setRead);
  }, [accountId, date, reloadKey, attempt, online]);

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
    const done = await markDayReviewed({ pendingKey, runWithPending }, foodDayReviews, accountId, date, reviewed);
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
