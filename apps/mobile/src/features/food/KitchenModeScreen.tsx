// SCR-100 kitchen mode (web: food/ui/KitchenModeScreen.tsx; F-127): one step of a recipe at a time in large type, back and
// next, and a timer for a step with minutes. The screen stays on while the steps are shown. One timer: it runs on
// across steps, names its step elsewhere, and ends with the rest timer's haptic.
import { tPrep } from '@reps/i18n/food-prep';
import { clockText, foodPrep, foodRecipes, type PrepStep, type Recipe } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { AppText, BackControl, Button, Card, Screen, useAnnounce } from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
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
  // The step (from 1) the timer was started on.
  const [timed, setTimed] = useState(0);
  const loaded = load.status === 'ready' ? load.value : null;
  const total = loaded?.steps.length ?? 0;
  // A reload can shorten the list under the open step.
  const index = Math.min(at, Math.max(0, total - 1));
  const step = loaded?.steps[index];
  useScreenAwake(step !== undefined, AWAKE_TAG);
  const position = tPrep('food.kitchen.position', { n: String(index + 1), total: String(total) });
  useAnnounce(step ? [position, step.text].join('. ') : null, { everywhere: true });
  const own = timed === index + 1;
  const stepNumber = String(timed);
  const ended = timer.remaining === 0;
  const endText = own ? tPrep('food.kitchen.timer.done') : tPrep('food.kitchen.timer.stepDone', { n: stepNumber });
  // Signalled once, when the time is up: the text changes with the open step, which is not another end.
  const spoken = useRef(endText);
  useEffect(() => {
    spoken.current = endText;
  });
  useEffect(() => {
    if (!ended) return;
    AccessibilityInfo.announceForAccessibility(spoken.current);
    void restEndHaptic();
  }, [ended]);

  if (loaded && !loaded.recipe) return <MissingRecipe />;

  const minutes = step?.minutes ?? null;
  const left = timer.running && timer.remaining !== null ? clockText(timer.remaining) : null;
  // One timer: a second start would silently replace another step's countdown, so it is offered once that one stops.
  const startable = minutes !== null && minutes > 0 && !timer.running;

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
          <Card>
            <AppText color="muted">{position}</AppText>
            <AppText variant="title">{step.text}</AppText>
          </Card>
          {left === null ? null : (
            <AppText variant="display">
              {own
                ? tPrep('food.kitchen.timer.left', { time: left })
                : tPrep('food.kitchen.timer.stepLeft', { n: stepNumber, time: left })}
            </AppText>
          )}
          {ended ? <AppText weight="700">{endText}</AppText> : null}
          {timer.running ? (
            <Button variant="secondary" label={tPrep('food.kitchen.timer.stop')} onPress={timer.stop} />
          ) : null}
          {startable ? (
            <Button
              variant="secondary"
              label={tPrep('food.kitchen.timer.start', { n: String(minutes) })}
              onPress={() => {
                if (timer.start(minutes * 60)) setTimed(index + 1);
              }}
            />
          ) : null}
          <Button
            variant="secondary"
            label={tPrep('food.kitchen.back')}
            disabled={index === 0}
            onPress={() => setAt(index - 1)}
          />
          <Button label={tPrep('food.kitchen.next')} disabled={index === total - 1} onPress={() => setAt(index + 1)} />
        </>
      ) : null}
    </Screen>
  );
}
