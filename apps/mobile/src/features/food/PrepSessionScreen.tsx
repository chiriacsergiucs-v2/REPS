// SCR-087 prep session (web: food/ui/PrepSessionScreen.tsx; F-114): the steps of the recipes in this week's plan as one
// checklist, a shared step once. The ticks are of this visit only; nothing is written.
import { t } from '@reps/i18n';
import { tPrep } from '@reps/i18n/food-prep';
import { buildPrepSession, foodPlans, foodPrep, weekPlan, weekStartOf, type PrepRead } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { AppText, BackControl, Card, Checkbox, ListRow, Screen, TextButton } from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { decimalText } from './shared.ts';

async function readWeek(accountId: AccountId, today: CivilDate) {
  const listed = await foodPlans.listPlans({ accountId, weekStart: weekStartOf(today) });
  if (!listed.ok) return listed;
  const plan = weekPlan(listed.value, weekStartOf(today));
  if (!plan) return ok<{ read: PrepRead | null }>({ read: null });
  const session = await foodPrep.readSession({ planId: plan.id });
  return session.ok ? ok<{ read: PrepRead | null }>({ read: session.value }) : session;
}

export function PrepSessionScreen() {
  const { accountId, today } = useJournalContext();
  if (accountId === null) return null;
  return <Prep key={accountId} accountId={accountId} today={today} />;
}

function Prep({ accountId, today }: { accountId: AccountId; today: CivilDate }) {
  const [load, reload] = useLoad(() => readWeek(accountId, today), {
    key: `${accountId}:${today}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const answer = load.status === 'ready' ? load.value.read : undefined;
  const session = answer ? buildPrepSession(answer) : null;
  // A recipe with no cooked weight (a copied library recipe) adds nothing to the ingredients.
  const unweighed = answer?.recipes.filter((r) => r.batchWeightGrams === null).map((r) => r.name) ?? [];
  const toggle = (key: string, checked: boolean) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {tPrep('food.prep.title')}
      </AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {answer === null ? <AppText color="muted">{tPrep('food.prep.noPlan')}</AppText> : null}
      {session && !session.ok ? <AppText color="muted">{tPrep('food.prep.noRecipes')}</AppText> : null}
      {answer === null || (session && !session.ok) ? (
        <TextButton label={tPrep('food.prep.toPlan')} onPress={foodRoutes.plan} />
      ) : null}
      {session?.ok ? (
        <>
          {session.value.tasks.length === 0 ? (
            <AppText color="muted">{tPrep('food.prep.noSteps')}</AppText>
          ) : (
            <>
              <AppText>{tPrep('food.prep.intro')}</AppText>
              <Card title={tPrep('food.prep.steps')}>
                {session.value.tasks.map((task) => (
                  <View key={task.key}>
                    <Checkbox
                      label={task.text}
                      checked={done.has(task.key)}
                      onChange={(checked) => toggle(task.key, checked)}
                    />
                    <AppText variant="caption" color="muted">
                      {[
                        ...(task.minutes === null ? [] : [tPrep('food.prep.minutes', { n: String(task.minutes) })]),
                        ...task.recipes.map((recipe) => recipe.name),
                      ].join(' · ')}
                    </AppText>
                  </View>
                ))}
              </Card>
            </>
          )}
          <Card title={tPrep('food.prep.batches')}>
            {session.value.batches.map((batch) => (
              <ListRow
                key={batch.recipeId}
                title={tPrep('food.prep.batch', { grams: decimalText(batch.batchGrams), name: batch.name })}
                onPress={() => foodRoutes.recipe(batch.recipeId)}
              />
            ))}
          </Card>
          <Card title={tPrep('food.prep.ingredients')}>
            {unweighed.length > 0 ? (
              <AppText color="muted">{tPrep('food.prep.notIncluded', { names: unweighed.join(', ') })}</AppText>
            ) : null}
            {session.value.ingredients.map((line) => (
              <ListRow
                key={line.foodId}
                title={line.name}
                trailing={
                  <AppText variant="caption" color="muted">
                    {[decimalText(line.grams), t('food.measure.g')].join(' ')}
                  </AppText>
                }
              />
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
