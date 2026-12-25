// SCR-090 Meal ideas (Task 315, PT-612; PF-056, F-117; UI-166): the library recipes that fit the energy left in the chosen
// day. The day's limit and unit are the person's own goal (the client's goal, else the one a trainer set); the database
// computes the remaining energy from the day totals and returns the ideas that fit, so nothing is recomputed or converted
// here (BR-003). A day with no goal shows the no-goal state and sends nothing: no limit is invented. An empty list is a
// value and shows its typed message. Out (Task 315): saving an idea to the diary, filters by time or budget, the
// preparation time (the data has none). All text through t() (QG-07).
import { useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { pluralText, t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { resolveGoal, type FoodGoal } from '@reps/domain-food/model';
import {
  MEAL_IDEAS_EMPTY_KEY,
  mealIdeasMessageKey,
  type MealIdeasError,
  type MealIdeasReads,
  type MealIdeasResult,
} from '@reps/domain-food';
import { Button, EmptyState, LoadingState, readFailureText } from '../../../ui-kit/index.ts';
import { energyText, type FoodContext } from './shared.ts';
import './food.css';

export interface MealIdeasScreenProps extends FoodContext {
  mealIdeas: MealIdeasReads;
  /** The day the ideas are for (the day view's link passes its own date). */
  date: CivilDate;
}

/** The "Meal ideas" entry of the day view (passed to FoodDayScreen only when F-117 is enabled, ADR-015). */
export const MealIdeasLink: ComponentType<FoodContext & { date: CivilDate; path(date: CivilDate): string }> = ({
  nav,
  date,
  path,
}) => (
  <a className="link link--standalone" href={nav.href(path(date))}>
    {t('food.ideas.link')}
  </a>
);

type Load =
  | { kind: 'loading' }
  | { kind: 'noGoal' }
  | { kind: 'ready'; result: MealIdeasResult }
  | { kind: 'refused'; error: MealIdeasError }
  | { kind: 'readError'; error: { readonly kind: string } };

/** The day's limit: the client's own goal first, then a trainer's (the order the day view shows them in). */
const limitGoal = (goals: ReadonlyArray<FoodGoal>, date: CivilDate): FoodGoal | null =>
  resolveGoal({ goals, date, setBy: 'client' }) ?? resolveGoal({ goals, date, setBy: 'trainer' });

export function MealIdeasScreen(props: MealIdeasScreenProps): ReactElement {
  const { data, mealIdeas, date } = props;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  const retry = (): void => {
    setLoad({ kind: 'loading' });
    setAttempt((n) => n + 1);
  };

  useEffect(() => {
    document.title = `${t('food.ideas.title')} · ${t('shell.wordmark')}`;
  }, []);

  useEffect(() => {
    let live = true;
    void (async () => {
      const goals = await data.getGoals();
      if (!live) return;
      if (!goals.ok) return setLoad({ kind: 'readError', error: goals.error });
      const goal = limitGoal(goals.value, date);
      if (!goal) return setLoad({ kind: 'noGoal' });
      const ideas = await mealIdeas.getMealIdeas({
        journalDate: date,
        limitEnergy: goal.energy.value,
        energyUnit: goal.energy.unit,
      });
      if (live) setLoad(ideas.ok ? { kind: 'ready', result: ideas.value } : { kind: 'refused', error: ideas.error });
    })();
    return () => {
      live = false;
    };
  }, [data, mealIdeas, date, attempt]);

  return (
    <div className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {t('food.ideas.title')}
      </h1>
      <p>{t('food.ideas.intro')}</p>
      {load.kind === 'loading' ? <LoadingState rows={3} /> : null}
      {load.kind === 'noGoal' ? (
        <div>
          <EmptyState text={t('food.ideas.noGoal')} />
          <a className="link link--standalone" href={props.nav.href(props.nav.goals())}>
            {t('food.goals.link')}
          </a>
        </div>
      ) : null}
      {load.kind === 'readError' ? (
        <div>
          <p role="alert">{readFailureText(load.error)}</p>
          <Button variant="secondary" onPress={retry}>
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
      {load.kind === 'refused' ? (
        <div>
          <p role="alert">{t(mealIdeasMessageKey(load.error))}</p>
          {load.error.kind === 'unit_mismatch' ? null : (
            <Button variant="secondary" onPress={retry}>
              {t('action.retry')}
            </Button>
          )}
        </div>
      ) : null}
      {load.kind === 'ready' ? <Ideas result={load.result} /> : null}
    </div>
  );
}

function Ideas({ result }: { result: MealIdeasResult }): ReactElement {
  return (
    <>
      <section aria-labelledby="meal-ideas-remaining">
        <h2 id="meal-ideas-remaining">{t('food.ideas.remainingTitle')}</h2>
        <p className="food__totals">
          {t('food.ideas.remaining', { energy: energyText(result.remaining, result.energyUnit) })}
        </p>
      </section>
      {result.kind === 'none' ? <EmptyState text={t(MEAL_IDEAS_EMPTY_KEY)} /> : null}
      {result.kind === 'ideas' ? (
        <section aria-labelledby="meal-ideas-list">
          <h2 id="meal-ideas-list">{t('food.ideas.listLabel')}</h2>
          <ul className="food__list">
            {result.ideas.map((idea) => (
              <li key={idea.id} className="food__entry">
                <span className="food__entry-text">{idea.title}</span>
                <span className="food__meta">
                  {pluralText(
                    t('food.ideas.portions', {
                      energy: energyText(idea.energyPerPortion, idea.energyUnit),
                      n: String(idea.portions),
                    }),
                    idea.portions,
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {result.otherUnitRecipes > 0 ? (
        <p className="food__meta">{t('food.ideas.otherUnit', { n: String(result.otherUnitRecipes) })}</p>
      ) : null}
    </>
  );
}
