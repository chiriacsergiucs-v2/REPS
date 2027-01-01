// SCR-063 Weekly summary (RT-39; Task 221, PF-052, Epic 145): the athlete's own week, Monday to Sunday (D-334, Question
// 116), composed in the app layer from two domain indexes: food's `food_week_totals` and strength's
// `strength_week_summary`. Neither domain imports the other (UI-D02, EN-3). Owner-only: both views filter on the
// caller; there is no trainer view and no recall sheet.
// It shows only what the two views provide: the energy total and entry count per unit, and the session, set and rep
// counts. Averages and macros against the target, adherence days, the weight trend and a training volume need data
// the views do not give; they are recorded on the task, not drawn here.
import { useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { addDays, type CivilDate, mondayOf, parseCivilDate } from '@reps/shared/time';
import { foodSeriesReads, foodWeekReads, type FoodSeriesReads, type FoodWeekReads } from '../../domains/food/index.ts';
import {
  strengthSeriesReads,
  strengthWeekReads,
  type StrengthSeriesReads,
  type StrengthWeekReads,
} from '../../domains/strength/index.ts';
import { Button, EmptyState, ScreenTitle, HeroImage, Icon } from '../../ui-kit/index.ts';
import { BackButton } from '../BackButton.tsx';
import { useRouter } from '../router.tsx';
import { useServices } from '../services.tsx';
import { useToday } from '../use-today.ts';
import { useWeekReads } from '../use-week-reads.ts';
import { FoodDays, StrengthDays, StrengthSessions } from './week-days.tsx';
import { saveSummaryPicture } from './summary-picture.ts';
import { FoodPart, foodLineText, StrengthPart, strengthLineTexts, weekLines, weekRangeText } from './week-parts.tsx';

const WEEK_PARAM = 'saptamana';

export interface WeeklySummaryProps {
  food?: FoodWeekReads;
  strength?: StrengthWeekReads;
  foodDays?: FoodSeriesReads;
  strengthDays?: StrengthSeriesReads;
}

export function WeeklySummary({
  food = foodWeekReads,
  strength = strengthWeekReads,
  foodDays = foodSeriesReads,
  strengthDays = strengthSeriesReads,
}: WeeklySummaryProps): ReactElement {
  const { now, data } = useServices();
  const thisWeek = mondayOf(useToday(now, data.zone));
  const { path, search, navigate } = useRouter();
  const asked = parseCivilDate(new URLSearchParams(search).get(WEEK_PARAM) ?? '');
  // Any day names its week; a missing, unreadable or future one shows this week.
  const weekStart = asked.ok && mondayOf(asked.value) <= thisWeek ? mondayOf(asked.value) : thisWeek;
  const [pictureNote, setPictureNote] = useState<string | null>(null);
  // One save at a time: a second press would be refused by the share sheet and download a file instead.
  const saving = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const { foodState, strengthState, setFoodState, setStrengthState, reset } = useWeekReads(
    food,
    strength,
    weekStart,
    attempt,
  );

  const goTo = (week: CivilDate): void => {
    reset();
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
      <div className="card weekly__head">
        <div className="weekly__top">
          <div>
            <p className="weekly__badge">
              <Icon name="calendar" />
              {t('weekly.badge')}
            </p>
            <ScreenTitle>{t('weekly.title')}</ScreenTitle>
            <p aria-live="polite" className="weekly__range">
              {range}
            </p>
          </div>
          <HeroImage art="saptamana" variant="thumb" />
        </div>
        <p className="weekly__privacy">
          <Icon name="lock" />
          {t('weekly.intro')}
        </p>
      </div>
      <div role="group" aria-label={t('weekly.title')} className="weekly__nav">
        <Button variant="secondary" icon="chevron-left" onPress={() => goTo(addDays(weekStart, -7))}>
          {t('weekly.previous')}
        </Button>
        <Button
          variant="secondary"
          pressed={weekStart === thisWeek}
          onPress={() => {
            // The shown week again reads nothing, so it must not go back to loading.
            if (weekStart !== thisWeek) goTo(thisWeek);
          }}
        >
          {t('weekly.thisWeek')}
        </Button>
        <Button variant="secondary" onPress={() => goTo(addDays(weekStart, 7))} locked={weekStart >= thisWeek}>
          {t('weekly.next')}
        </Button>
      </div>
      {noData ? <EmptyState text={t('weekly.empty')} /> : null}
      {noData ? null : (
        <>
          <FoodPart
            days={<FoodDays reads={foodDays} weekStart={weekStart} />}
            state={foodState}
            onRetry={() => {
              setFoodState({ status: 'loading' });
              setAttempt((n) => n + 1);
            }}
          />
          <StrengthPart
            days={
              <StrengthSessions
                data={data.strength}
                weekStart={weekStart}
                fallback={<StrengthDays reads={strengthDays} weekStart={weekStart} />}
              />
            }
            state={strengthState}
            onRetry={() => {
              setStrengthState({ status: 'loading' });
              setAttempt((n) => n + 1);
            }}
          />
          {foodState.status === 'ready' && strengthState.status === 'ready' ? (
            <Button variant="primary" icon="download" onPress={savePicture}>
              {t('weekly.picture.save')}
            </Button>
          ) : null}
          <p aria-live="polite">{pictureNote}</p>
        </>
      )}
    </section>
  );
}
