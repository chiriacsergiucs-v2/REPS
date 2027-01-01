// SCR-090 Meal ideas (Task 315, PT-612; PF-056, F-117; UI-166): the library recipes that fit the energy left in the chosen
// day. The day's limit and unit are the person's own goal (the client's goal, else the one a trainer set); the database
// computes the remaining energy from the day totals and returns the ideas that fit, so nothing is recomputed or converted
// here (BR-003). A day with no goal shows the no-goal state and sends nothing: no limit is invented. An empty list is a
// value and shows its typed message. The cook time and cost filters (Task 326) are applied by the database. Out: saving
// an idea to the diary. All text through t() (QG-07).
import { useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { pluralText, t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { resolveGoal, type FoodGoal } from '@reps/domain-food/model';
import {
  MEAL_IDEAS_EMPTY_KEY,
  type CostLevel,
  mealIdeasMessageKey,
  type MealIdeasError,
  type MealIdeasReads,
  type MealIdeasResult,
} from '@reps/domain-food';
import {
  Button,
  Card,
  EmptyState,
  Icon,
  ListRow,
  LoadingState,
  NumberField,
  readFailureText,
  ReadError,
  useFocusRefusal,
  useShowMore,
  HeroImage,
} from '../../../ui-kit/index.ts';
import { energyText, type FoodContext } from './shared.ts';
import './food.css';

export interface MealIdeasScreenProps extends FoodContext {
  mealIdeas: MealIdeasReads;
  /** The day the ideas are for (the day view's link passes its own date). */
  date: CivilDate;
  /** The library recipe of an idea; absent while the library is off. */
  recipeHref?: ((id: Uuid) => string) | undefined;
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

const COST_LEVELS: ReadonlyArray<CostLevel> = ['cheap', 'medium', 'expensive'];
const WHOLE_MINUTES = /^\d{1,9}$/;

type Filters = { maxCookMinutes?: number; maxCostLevel?: CostLevel };

export function MealIdeasScreen(props: MealIdeasScreenProps): ReactElement {
  const { data, mealIdeas, date } = props;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [minutes, setMinutes] = useState('');
  const [cost, setCost] = useState<CostLevel | ''>('');
  const [minutesRefused, setMinutesRefused] = useState(false);
  // What was last applied; typing alone asks nothing.
  const [filters, setFilters] = useState<Filters>({});

  const [form, refused] = useFocusRefusal<HTMLFormElement>();

  const apply = (): void => {
    const typed = minutes.trim();
    if (typed !== '' && !WHOLE_MINUTES.test(typed)) {
      setMinutesRefused(true);
      return refused();
    }
    setMinutesRefused(false);
    setFilters({
      ...(typed === '' ? {} : { maxCookMinutes: Number(typed) }),
      ...(cost === '' ? {} : { maxCostLevel: cost }),
    });
    retry();
  };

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
        ...filters,
      });
      if (live) setLoad(ideas.ok ? { kind: 'ready', result: ideas.value } : { kind: 'refused', error: ideas.error });
    })();
    return () => {
      live = false;
    };
  }, [data, mealIdeas, date, filters, attempt]);

  return (
    <div className="screen food">
      <div className="card food__ideas-hero">
        <HeroImage art="idei-de-mese" variant="banner" />
        <h1 tabIndex={-1} className="screen__title">
          {t('food.ideas.title')}
        </h1>
        <p>{t('food.ideas.intro')}</p>
      </div>
      {load.kind !== 'noGoal' ? (
        <form
          className="card"
          ref={form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <NumberField
            id="meal-ideas-minutes"
            label={t('food.ideas.filter.cookMinutes')}
            integer
            value={minutes}
            onChange={setMinutes}
            {...(minutesRefused ? { error: t('food.ideas.invalid.maxCookMinutes') } : {})}
          />
          <label className="field">
            <span className="field__label">{t('food.ideas.filter.cost')}</span>
            <select value={cost} onChange={(event) => setCost(event.target.value as CostLevel | '')}>
              <option value="">{t('food.ideas.filter.anyCost')}</option>
              {COST_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {t(`food.ideas.cost.${level}`)}
                </option>
              ))}
            </select>
          </label>
          <Button variant="primary" type="submit">
            {t('food.ideas.filter.apply')}
          </Button>
        </form>
      ) : null}
      {load.kind === 'loading' ? <LoadingState rows={3} /> : null}
      {load.kind === 'noGoal' ? (
        <div>
          <EmptyState text={t('food.ideas.noGoal')} />
          <a className="link link--standalone" href={props.nav.href(props.nav.goals())}>
            {t('food.goals.link')}
          </a>
        </div>
      ) : null}
      {load.kind === 'readError' ? <ReadError text={readFailureText(load.error)} onRetry={retry} /> : null}
      {load.kind === 'refused' ? (
        <ReadError
          text={t(mealIdeasMessageKey(load.error))}
          onRetry={load.error.kind === 'unit_mismatch' ? undefined : retry}
        />
      ) : null}
      {load.kind === 'ready' ? (
        <Ideas
          result={load.result}
          filtered={Object.keys(filters).length > 0}
          recipeHref={props.recipeHref}
          goalsHref={props.nav.href(props.nav.goals())}
        />
      ) : null}
    </div>
  );
}

/** The database answers at most this many (C-FO-63). */
const IDEAS_CAP = 50;

function Ideas({
  result,
  filtered,
  recipeHref,
  goalsHref,
}: {
  result: MealIdeasResult;
  filtered: boolean;
  recipeHref: MealIdeasScreenProps['recipeHref'];
  goalsHref: string;
}): ReactElement {
  const { shown, more } = useShowMore(result.kind === 'ideas' ? result.ideas : []);
  return (
    <>
      <Card title={t('food.ideas.remainingTitle')}>
        <div className="food__ideas-remaining">
          <div>
            <p className="food__totals food__metric">
              {t('food.ideas.remaining', { energy: energyText(result.remaining, result.energyUnit) })}
            </p>
            <a className="link link--standalone" href={goalsHref}>
              {t('food.goals.link')}
            </a>
          </div>
          <span className="row__icon">
            <Icon name="flame" size={24} />
          </span>
        </div>
      </Card>
      {result.kind === 'none' ? (
        <EmptyState text={t(filtered ? 'food.ideas.emptyFiltered' : MEAL_IDEAS_EMPTY_KEY)} />
      ) : null}
      {result.kind === 'ideas' ? (
        <section className="food__ideas" aria-labelledby="meal-ideas-list">
          <h2 id="meal-ideas-list" className="food__plan-heading">
            {t('food.ideas.listLabel')}
          </h2>
          <ul className="food__ideas-list">
            {shown.map((idea) => (
              <li key={idea.id} className="card card--compact">
                <ListRow
                  icon="utensils"
                  {...(recipeHref ? { to: recipeHref(idea.id) } : {})}
                  title={idea.title}
                  meta={pluralText(
                    t('food.ideas.portions', {
                      energy: energyText(idea.energyPerPortion, idea.energyUnit),
                      n: String(idea.portions),
                    }),
                    idea.portions,
                  )}
                />
                {idea.cookMinutes !== null || idea.costLevel !== null ? (
                  <p className="food__pills">
                    {idea.cookMinutes !== null ? (
                      <span className="badge">
                        <Icon name="clock" />
                        {t('food.ideas.minutes', { n: String(idea.cookMinutes) })}
                      </span>
                    ) : null}
                    {idea.costLevel !== null ? (
                      <span className="badge food__badge--cost">
                        {t('food.ideas.costBadge', { cost: t(`food.ideas.cost.${idea.costLevel}`).toLowerCase() })}
                      </span>
                    ) : null}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
          {more}
          {result.ideas.length >= IDEAS_CAP ? (
            <p className="food__meta">{t('food.ideas.capped', { n: String(IDEAS_CAP) })}</p>
          ) : null}
        </section>
      ) : null}
      {result.otherUnitRecipes > 0 ? (
        <p className="food__meta">{t('food.ideas.otherUnit', { n: String(result.otherUnitRecipes) })}</p>
      ) : null}
    </>
  );
}
