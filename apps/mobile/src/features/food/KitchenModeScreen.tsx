// SCR-100 kitchen mode (web: food/ui/KitchenModeScreen.tsx; F-127): one step of a recipe at a time in large type, back and
// next, and a timer for a step with minutes. The screen stays on while the steps are shown. The timer is of the open step
// and stops on leaving it.
import { tPrep } from '@reps/i18n/food-prep';
import { clockText, foodPrep, foodRecipes, type PrepStep, type Recipe } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { AppText, BackControl, Button, Screen, useAnnounce } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { restEndHaptic, useScreenAwake } from '../../platform/rest-alerts.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { MissingRecipe } from './MissingRecipe.tsx';
import { useStepTimer } from './use-step-timer.ts';

/** Its own keep-awake tag, so releasing it never ends the rest timer's. */
const AWAKE_TAG = 'reps-kitchen';

async function readRecipe(accountId: AccountId, recipeId: Uuid) {
  const [listed, steps] = await Promise.all([
    foodRecipes.listRecipes({ accountId }),
    foodPrep.listSteps({ accountId, recipeId }),
  ]);
  if (!listed.ok) return listed;
  if (!steps.ok) return steps;
  return ok<{ recipe: Recipe | null; steps: PrepStep[] }>({
    recipe: listed.value.find((recipe) => recipe.id === recipeId) ?? null,
    steps: steps.value,
  });
}

export function KitchenModeScreen({ recipeId }: { recipeId: Uuid }) {
  const { accountId } = useJournalContext();
  if (accountId === null) return null;
  return <Kitchen key={accountId} accountId={accountId} recipeId={recipeId} />;
}

function Kitchen({ accountId, recipeId }: { accountId: AccountId; recipeId: Uuid }) {
  const [load, reload] = useLoad(() => readRecipe(accountId, recipeId), {
    key: `${accountId}:${recipeId}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [at, setAt] = useState(0);
  const timer = useStepTimer();
  const loaded = load.status === 'ready' ? load.value : null;
  const total = loaded?.steps.length ?? 0;
  // A reload can shorten the list under the open step.
  const index = Math.min(at, Math.max(0, total - 1));
  const step = loaded?.steps[index];
  useScreenAwake(step !== undefined, AWAKE_TAG);
  const position = tPrep('food.kitchen.position', { n: String(index + 1), total: String(total) });
  useAnnounce(step ? [position, step.text].join('. ') : null, { everywhere: true });
  // Announced once, when the time is up.
  const timeUp = timer.remaining === 0 ? tPrep('food.kitchen.timer.done') : null;
  useAnnounce(timeUp);
  useEffect(() => {
    if (timeUp) void restEndHaptic();
  }, [timeUp]);

  if (loaded && !loaded.recipe) return <MissingRecipe />;

  const go = (to: number) => {
    timer.stop();
    setAt(to);
  };
  const minutes = step?.minutes ?? null;

  return (
    <Screen scroll>
      <BackControl label={tPrep('food.kitchen.exit')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {loaded?.recipe?.name ?? tPrep('food.kitchen.title')}
      </AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {loaded && total === 0 ? <AppText color="muted">{tPrep('food.kitchen.empty')}</AppText> : null}
      {step ? (
        <>
          <AppText color="muted">{position}</AppText>
          <AppText variant="title">{step.text}</AppText>
          {minutes !== null && minutes > 0 ? (
            <>
              {timer.running && timer.remaining !== null ? (
                <AppText variant="display">
                  {tPrep('food.kitchen.timer.left', { time: clockText(timer.remaining) })}
                </AppText>
              ) : null}
              {timeUp ? <AppText weight="700">{timeUp}</AppText> : null}
              <Button
                variant="secondary"
                label={
                  timer.running
                    ? tPrep('food.kitchen.timer.stop')
                    : tPrep('food.kitchen.timer.start', { n: String(minutes) })
                }
                onPress={() => (timer.running ? timer.stop() : void timer.start(minutes * 60))}
              />
            </>
          ) : null}
          <Button
            variant="secondary"
            label={tPrep('food.kitchen.back')}
            disabled={index === 0}
            onPress={() => go(index - 1)}
          />
          <Button label={tPrep('food.kitchen.next')} disabled={index === total - 1} onPress={() => go(index + 1)} />
        </>
      ) : null}
    </Screen>
  );
}
