// SCR-063 Weekly summary (RT-39; Task 221, PF-052, Epic 145): the athlete's own week, Monday to Sunday (D-334, Question
// 116), composed in the app layer from two domain indexes: food's `food_week_totals` and strength's
// `strength_week_summary`. Neither domain imports the other (UI-D02, EN-3). Owner-only: both views filter on the
// caller; there is no trainer view and no recall sheet.
// It shows only what the two views provide: the energy total and entry count per unit, and the session, set and rep
// counts. Averages and macros against the target, adherence days, the weight trend and a training volume need data
// the views do not give; they are recorded on the task, not drawn here.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { addDays, civilDateAt, type CivilDate, deviceZone, mondayOf, parseCivilDate } from '@reps/shared/time';
import { foodWeekReads, type FoodWeekReads, type WeekTotals } from '../../domains/food/index.ts';
import { strengthWeekReads, type StrengthWeekReads, type WeekSummary } from '../../domains/strength/index.ts';
import { Button, EmptyState, type Load, ScreenTitle } from '../../ui-kit/index.ts';
import { BackButton } from '../BackButton.tsx';
import { useRouter } from '../router.tsx';
import { useServices } from '../services.tsx';
import { saveSummaryPicture } from './summary-picture.ts';
import { FoodPart, foodLineText, StrengthPart, strengthLineTexts, weekLines, weekRangeText } from './week-parts.tsx';

const WEEK_PARAM = 'saptamana';

export interface WeeklySummaryProps {
  food?: FoodWeekReads;
  strength?: StrengthWeekReads;
}

export function WeeklySummary({
  food = foodWeekReads,
  strength = strengthWeekReads,
}: WeeklySummaryProps): ReactElement {
  const { now, data } = useServices();
  const thisWeek = useMemo(() => mondayOf(civilDateAt(now(), data.zone ?? deviceZone())), [now, data]);
  const { path, search, navigate } = useRouter();
  const asked = parseCivilDate(new URLSearchParams(search).get(WEEK_PARAM) ?? '');
  // Any day names its week; a missing, unreadable or future one shows this week.
  const weekStart = asked.ok && mondayOf(asked.value) <= thisWeek ? mondayOf(asked.value) : thisWeek;
  const [foodState, setFoodState] = useState<Load<WeekTotals>>({ status: 'loading' });
  const [strengthState, setStrengthState] = useState<Load<WeekSummary | null>>({ status: 'loading' });
  const [pictureNote, setPictureNote] = useState<string | null>(null);
  // One save at a time: a second press would be refused by the share sheet and download a file instead.
  const saving = useRef(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void food.getWeekTotals(weekStart).then((r) => {
      if (live) setFoodState(r.ok ? { status: 'ready', value: r.value } : { status: 'error', error: r.error });
    });
    void strength.getWeekSummary(weekStart).then((r) => {
      if (live) setStrengthState(r.ok ? { status: 'ready', value: r.value } : { status: 'error', error: r.error });
    });
    return () => {
      live = false;
    };
  }, [food, strength, weekStart, attempt]);

  const goTo = (week: CivilDate): void => {
    setFoodState({ status: 'loading' });
    setStrengthState({ status: 'loading' });
    navigate(`${path}?${WEEK_PARAM}=${week}`, { replace: true });
  };
  const noData =
    foodState.status === 'ready' &&
    strengthState.status === 'ready' &&
    weekLines(foodState.value).length === 0 &&
    (strengthState.value === null || strengthState.value.sessionCount === 0);
  const range = weekRangeText(weekStart);
  const pictureLines = (): string[] => {
    const lines: string[] = [];
    if (foodState.status === 'ready') {
      for (const line of weekLines(foodState.value)) lines.push(foodLineText(line));
    }
    if (strengthState.status === 'ready' && strengthState.value !== null && strengthState.value.sessionCount > 0) {
      lines.push(...strengthLineTexts(strengthState.value));
    }
    return lines;
  };
  const savePicture = (): void => {
    if (saving.current) return;
    saving.current = true;
    setPictureNote(null);
    void saveSummaryPicture({
      title: t('weekly.title'),
      range,
      lines: pictureLines(),
      fileName: t('weekly.picture.file'),
    }).then((r) => {
      saving.current = false;
      setPictureNote(
        !r.ok
          ? t('weekly.picture.failed')
          : r.how === 'cancelled'
            ? null
            : t(r.how === 'shared' ? 'weekly.picture.shared' : 'weekly.picture.downloaded'),
      );
    });
  };

  return (
    <section className="weekly">
      <BackButton />
      <ScreenTitle>{t('weekly.title')}</ScreenTitle>
      <p>{t('weekly.intro')}</p>
      <div role="group" aria-label={t('weekly.title')} className="weekly__nav">
        <Button variant="secondary" icon="chevron-left" onPress={() => goTo(addDays(weekStart, -7))}>
          {t('weekly.previous')}
        </Button>
        <Button
          variant="secondary"
          onPress={() => goTo(addDays(weekStart, 7))}
          {...(weekStart >= thisWeek ? { blockedReason: t('weekly.thisWeek') } : {})}
        >
          {t('weekly.next')}
        </Button>
      </div>
      <p aria-live="polite" className="weekly__range">
        {range}
      </p>
      {noData ? <EmptyState text={t('weekly.empty')} /> : null}
      {noData ? null : (
        <>
          <FoodPart
            state={foodState}
            onRetry={() => {
              setFoodState({ status: 'loading' });
              setAttempt((n) => n + 1);
            }}
          />
          <StrengthPart
            state={strengthState}
            onRetry={() => {
              setStrengthState({ status: 'loading' });
              setAttempt((n) => n + 1);
            }}
          />
          {foodState.status === 'ready' && strengthState.status === 'ready' ? (
            <Button variant="secondary" onPress={savePicture}>
              {t('weekly.picture.save')}
            </Button>
          ) : null}
          <p aria-live="polite">{pictureNote}</p>
        </>
      )}
    </section>
  );
}
