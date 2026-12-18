// The food part of SCR-010 Journal today (F-017; screens.md SCR-010): today's logged-energy total (CMP-100, nothing
// numeric for a day with no entries, AC-F017-05), the macro totals (Task 77) with the macro breakdown (Task 82), the add menu (CMP-104) and "Vezi ziua" (SCR-011). It loads and fails
// on its own, so the workout section stays usable when this one fails (SCR-010 Error state).
import { useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Button, EmptyState, LoadingState } from '../../../ui-kit/index.ts';
import type { FoodDay } from '@reps/domain-food/data';
import type { FoodEntry } from '@reps/domain-food/model';
import type { CivilDate } from '@reps/shared/time';
import { AddFoodMenu, DayTotalsLines, type FoodDayScreenProps } from './FoodDayScreen.tsx';
import { MacroTotals } from './MacroTotalsLazy.tsx';
import type { FoodContext } from './shared.ts';

export interface FoodDaySummaryProps extends FoodContext {
  /** The add-menu items of the enabled features (CMP-104 reads no flag, RV3-025). */
  addItems: FoodDayScreenProps['addItems'];
  /** The net-carbohydrate toggle (Task 305), passed only when its feature is enabled. */
  NetCarbsSlot?: ComponentType<FoodContext & { date: CivilDate; entries: ReadonlyArray<FoodEntry> }> | undefined;
}

type Load = { kind: 'loading' } | { kind: 'ready'; day: FoodDay } | { kind: 'error' } | { kind: 'offline' };

export function FoodDaySummary(props: FoodDaySummaryProps): ReactElement {
  const { data, accountId, nav, today } = props;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void data.getFoodDay({ date: today, accountId }).then((day) => {
      if (!live) return;
      if (day.ok) setLoad({ kind: 'ready', day: day.value });
      else
        setLoad((prev) =>
          day.error.kind === 'offline' ? (prev.kind === 'ready' ? prev : { kind: 'offline' }) : { kind: 'error' },
        );
    });
    return () => {
      live = false;
    };
  }, [data, accountId, today, attempt]);

  return (
    <>
      {load.kind === 'loading' ? <LoadingState rows={2} /> : null}
      {load.kind === 'error' ? (
        <div>
          <p role="alert">{t('error.generic')}</p>
          <Button variant="secondary" onPress={() => setAttempt((n) => n + 1)}>
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
      {load.kind === 'offline' ? <EmptyState text={t('food.day.offlineNotLoaded')} /> : null}
      {load.kind === 'ready' && load.day.entries.length === 0 ? <EmptyState text={t('journal.food.empty')} /> : null}
      {load.kind === 'ready' ? <DayTotalsLines totals={load.day.totals} /> : null}
      {load.kind === 'ready' && load.day.entries.length > 0 ? (
        <MacroTotals {...props} date={today} reloadKey={attempt} totals={load.day.totals} />
      ) : null}
      {props.NetCarbsSlot && load.kind === 'ready' ? (
        <props.NetCarbsSlot {...props} date={today} entries={load.day.entries} />
      ) : null}
      <AddFoodMenu {...props} date={today} items={props.addItems} />
      <a className="link link--standalone" href={nav.href(nav.day(today))}>
        {t('journal.seeDay')}
      </a>
    </>
  );
}
