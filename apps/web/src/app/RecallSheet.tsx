// The periodic recall sheet (Task 222, PF-052, F-121; owner decision G9 2026-12-20): a short look back at last week
// (Monday to Sunday, D-334) shown when the app opens, only when that week has data (owner decision 2026-12-23), no more
// often than monthly (Question 116), and dismissed through C-ID-16. The dismissal date is server-side, owner-only state; there is no device-store field and no trainer path.
// It is composed in the app layer from the food and strength week views and loads only when the sheet is due (D-481).
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import { addDays, civilDateAt, type CivilDate, deviceZone } from '@reps/shared/time';
import { foodWeekReads, type FoodWeekReads, type WeekTotals } from '../domains/food/index.ts';
import { strengthWeekReads, type StrengthWeekReads, type WeekSummary } from '../domains/strength/index.ts';
import { afterDialogClosed, BottomSheet, Button, useToast } from '../ui-kit/index.ts';
import { PATHS } from './routes.ts';
import { useRouter } from './router.tsx';
import { FoodPart, StrengthPart, weekRangeText, type Load } from './routes/week-parts.tsx';
import { useServices } from './services.tsx';
import { mondayOf } from './week.ts';

export interface RecallSheetProps {
  /** Called once the sheet is done, whether or not the dismissal was stored. */
  onDone: () => void;
  food?: FoodWeekReads;
  strength?: StrengthWeekReads;
}

export function RecallSheet({
  onDone,
  food = foodWeekReads,
  strength = strengthWeekReads,
}: RecallSheetProps): ReactElement | null {
  const { account, now, data } = useServices();
  const { navigate } = useRouter();
  const toast = useToast();
  const today = useMemo<CivilDate>(() => civilDateAt(now(), data.zone ?? deviceZone()), [now, data]);
  const weekStart = useMemo(() => addDays(mondayOf(today), -7), [today]);
  const [foodState, setFoodState] = useState<Load<WeekTotals>>({ status: 'loading' });
  const [strengthState, setStrengthState] = useState<Load<WeekSummary | null>>({ status: 'loading' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    void food.getWeekTotals(weekStart).then((r) => {
      if (live) setFoodState(r.ok ? { status: 'ready', value: r.value } : { status: 'failed', error: r.error });
    });
    void strength.getWeekSummary(weekStart).then((r) => {
      if (live) setStrengthState(r.ok ? { status: 'ready', value: r.value } : { status: 'failed', error: r.error });
    });
    return () => {
      live = false;
    };
  }, [food, strength, weekStart]);

  // Owner decision 2026-12-23: only when last week has a food entry or a workout; a new account meets no empty week.
  const hasData =
    (foodState.status === 'ready' && foodState.value.lines.length > 0) ||
    (strengthState.status === 'ready' && (strengthState.value?.sessionCount ?? 0) > 0);
  if (!account || !hasData) return null;
  const accountId = account.id;
  const range = weekRangeText(weekStart);

  // The dismissal is the one command of the sheet. A failed answer (no connection, unconfirmed) closes the sheet for
  // this launch and says so; the sheet may then show again at the next launch (nothing is queued, ADR-010).
  const dismiss = (then?: () => void): void => {
    if (saving) return;
    setSaving(true);
    void runWithPending(pendingKey(accountId, 'identity_dismiss_recall'), { dismissedOn: today }, (operationId) =>
      data.identity.dismissRecall({ dismissedOn: today }, { operationId, accountId }),
    ).then((result) => {
      if (!result.ok) toast.show({ text: t('recall.notSaved'), tone: 'info' });
      // `then` runs first: its navigation is queued with `afterDialogClosed`, so the dialog's own history entry is
      // removed before the new entry is pushed (A5-6); onDone unmounts the dialog.
      then?.();
      onDone();
    });
  };

  return (
    <BottomSheet
      open
      title={t('recall.title')}
      onClose={() => dismiss()}
      disabled={saving}
      footer={
        <>
          <Button
            variant="primary"
            onPress={() => dismiss(() => afterDialogClosed(() => navigate(PATHS.weekly)))}
            busy={saving}
          >
            {t('recall.open')}
          </Button>
          <Button variant="secondary" onPress={() => dismiss()} busy={saving}>
            {t('recall.dismiss')}
          </Button>
        </>
      }
    >
      <p>{t('recall.intro', { range })}</p>
      <FoodPart state={foodState} />
      <StrengthPart state={strengthState} />
      <p>{t('recall.note')}</p>
    </BottomSheet>
  );
}
