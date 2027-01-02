// The food part of SCR-010 Journal today (F-017; screens.md SCR-010): today's logged-energy total (CMP-100, nothing
// numeric for a day with no entries, AC-F017-05), the macro totals (Task 77) with the macro breakdown (Task 82), the add menu (CMP-104) and "Vezi ziua" (SCR-011). It loads and fails
// on its own, so the workout section stays usable when this one fails (SCR-010 Error state).
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { EmptyState, ListRow, LoadingState, readFailureText, ReadError } from '../../../ui-kit/index.ts';
import type { FoodDay } from '@reps/domain-food/data';
import { resolveGoal, type FoodGoal } from '@reps/domain-food/model';
import { AddFoodMenu, DayTotalsLines, type FoodDayScreenProps } from './FoodDayScreen.tsx';
import { EnergyLeft } from './EnergyLeft.tsx';
import { MacroTotals } from './MacroTotalsLazy.tsx';
import type { FoodContext } from './shared.ts';

export interface FoodDaySummaryProps extends FoodContext {
  /** The add-menu items of the enabled features (CMP-104 reads no flag, RV3-025). */
  addItems: FoodDayScreenProps['addItems'];
  addVariant?: 'primary' | 'secondary';
}

type Load =
  | { kind: 'loading' }
  | { kind: 'ready'; day: FoodDay; date: string }
  | { kind: 'error'; error: { readonly kind: string } }
  | { kind: 'offline' };

export function FoodDaySummary(props: FoodDaySummaryProps): ReactElement {
  const { data, accountId, nav, today } = props;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [goals, setGoals] = useState<FoodGoal[]>([]);

  useEffect(() => {
    let live = true;
    void data.getFoodDay({ date: today, accountId }).then((day) => {
      if (!live) return;
      if (day.ok) setLoad({ kind: 'ready', day: day.value, date: today });
      else
        setLoad((prev) =>
          day.error.kind === 'offline'
            ? prev.kind === 'ready' && prev.date === today
              ? prev
              : { kind: 'offline' }
            : { kind: 'error', error: day.error },
        );
    });
    return () => {
      live = false;
    };
  }, [data, accountId, today, attempt]);

  const targets = resolveGoal({ goals, date: today, setBy: 'client' });

  return (
    <>
      {load.kind === 'loading' ? <LoadingState rows={2} /> : null}
      {load.kind === 'error' ? (
        <ReadError text={readFailureText(load.error)} onRetry={() => setAttempt((n) => n + 1)} />
      ) : null}
      {load.kind === 'offline' ? <EmptyState text={t('food.day.offlineNotLoaded')} /> : null}
      {load.kind === 'ready' && load.day.entries.length === 0 ? <EmptyState text={t('journal.food.empty')} /> : null}
      {__FEATURE_F_093__ && load.kind === 'ready' ? (
        <EnergyLeft {...props} date={today} totals={load.day.totals} onGoals={setGoals} />
      ) : null}
      {load.kind === 'ready' ? <DayTotalsLines totals={load.day.totals} /> : null}
      {load.kind === 'ready' && load.day.entries.length > 0 ? (
        <MacroTotals
          {...props}
          date={today}
          reloadKey={attempt}
          totals={load.day.totals}
          {...(targets ? { targets } : {})}
        />
      ) : null}
      <AddFoodMenu {...props} date={today} items={props.addItems} variant={props.addVariant} />
      <ul className="list">
        <li>
          <ListRow to={nav.href(nav.day(today))} title={t('journal.seeDay')} />
        </li>
      </ul>
    </>
  );
}
