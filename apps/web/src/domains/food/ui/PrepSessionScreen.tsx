// SCR-087 Prep session (Task 179, PT-240; F-114; drawing UI-163): the steps of the recipes in this week's plan as one
// checklist, a shared step once. The ticks are of this visit only; nothing is written. The order is the stored one and
// is changed on each recipe's page. Not shown from the drawing: the start button, which has no defined behaviour.
import { useCallback, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tPrep } from '@reps/i18n/food-prep';
import { buildPrepSession, weekStartOf } from '@reps/domain-food/model';
import type { FoodPlans, FoodPrep, PrepRead } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import {
  Card,
  Checkbox,
  EmptyState,
  LoadingState,
  readFailureText,
  ReadError,
  useDocumentTitle,
  useLoad,
} from '../../../ui-kit/index.ts';
import { weekPlan } from './plan-week.ts';
import { decimalText, type FoodContext } from './shared.ts';
import './food.css';

export interface PrepSessionScreenProps extends FoodContext {
  plans: Pick<FoodPlans, 'listPlans'>;
  prep: Pick<FoodPrep, 'readSession'>;
  planHref: string;
  recipeHref(recipeId: Uuid): string;
}

export function PrepSessionScreen(props: PrepSessionScreenProps): ReactElement {
  const { plans, prep, accountId, today } = props;
  const read = useCallback(async () => {
    const listed = await plans.listPlans({ accountId, weekStart: weekStartOf(today) });
    if (!listed.ok) return listed;
    const plan = weekPlan(listed.value, weekStartOf(today));
    if (!plan) return ok<{ read: PrepRead | null }>({ read: null });
    const session = await prep.readSession({ planId: plan.id });
    return session.ok ? ok<{ read: PrepRead | null }>({ read: session.value }) : session;
  }, [plans, prep, accountId, today]);
  const [load, reload] = useLoad<{ read: PrepRead | null }, { readonly kind: string }>(read);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  useDocumentTitle(tPrep('food.prep.title'));

  const answer = load.status === 'ready' ? load.value.read : undefined;
  const session = answer ? buildPrepSession(answer) : null;
  // A copied library recipe has no weighed batch and no ingredient rows, so the sum leaves it out.
  const skipped = answer?.recipes.filter((r) => r.batchWeightGrams === null).map((r) => r.name) ?? [];
  const toPlan = (
    <a className="link link--standalone" href={props.planHref}>
      {tPrep('food.prep.toPlan')}
    </a>
  );
  const toggle = (key: string, checked: boolean) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });

  return (
    <div className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {tPrep('food.prep.title')}
      </h1>
      {load.status === 'loading' ? <LoadingState rows={4} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {answer === null ? <EmptyState text={tPrep('food.prep.noPlan')} action={toPlan} /> : null}
      {session && !session.ok ? <EmptyState text={tPrep('food.prep.noRecipes')} action={toPlan} /> : null}
      {session?.ok ? (
        <>
          {session.value.tasks.length === 0 ? (
            <EmptyState text={tPrep('food.prep.noSteps')} />
          ) : (
            <>
              <p>{tPrep('food.prep.intro')}</p>
              <Card title={tPrep('food.prep.steps')}>
                <ol className="food__list">
                  {session.value.tasks.map((task) => (
                    <li key={task.key} className="food__entry">
                      <Checkbox
                        label={task.text}
                        checked={done.has(task.key)}
                        onChange={(checked) => toggle(task.key, checked)}
                        hint={[
                          ...(task.minutes === null ? [] : [tPrep('food.prep.minutes', { n: String(task.minutes) })]),
                          ...task.recipes.map((recipe) => recipe.name),
                        ].join(' · ')}
                      />
                    </li>
                  ))}
                </ol>
              </Card>
            </>
          )}
          <Card title={tPrep('food.prep.batches')}>
            <ul className="food__list">
              {session.value.batches.map((batch) => (
                <li key={batch.recipeId} className="food__entry">
                  <a className="link link--standalone" href={props.recipeHref(batch.recipeId)}>
                    {tPrep('food.prep.batch', { grams: decimalText(batch.batchGrams), name: batch.name })}
                  </a>
                </li>
              ))}
            </ul>
          </Card>
          <Card title={tPrep('food.prep.ingredients')}>
            {skipped.length > 0 ? <p>{tPrep('food.prep.notIncluded', { names: skipped.join(', ') })}</p> : null}
            <ul className="food__list">
              {session.value.ingredients.map((line) => (
                <li key={line.foodId} className="food__entry">
                  <span className="food__entry-text">{line.name}</span>
                  <span className="food__meta">
                    {decimalText(line.grams)} {t('food.measure.g')}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}
    </div>
  );
}
