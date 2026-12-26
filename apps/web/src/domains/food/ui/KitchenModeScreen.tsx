// SCR-100 Kitchen mode (Task 183, PT-244; F-127; drawing UI-176): one step of a recipe at a time in large type, back and
// next, and a timer for a step with minutes. The screen stays on while the steps are shown, where the browser allows it;
// nothing says it does, since the lock may be refused (Task 182). The timer is of the open step and stops on leaving it.
// Not shown from the drawing: the ingredients of a step (no data links them to it).
import { useCallback, useState, type ReactElement, type ReactNode } from 'react';
import { tPrep } from '@reps/i18n/food-prep';
import type { FoodPrep, FoodRecipes, PrepStep, Recipe } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import {
  Button,
  EmptyState,
  LoadingState,
  readFailureText,
  ReadError,
  useDocumentTitle,
  useLoad,
} from '../../../ui-kit/index.ts';
import { useStepTimer } from './use-step-timer.ts';
import { useWakeLock } from './use-wake-lock.ts';
import './food.css';

export interface KitchenModeScreenProps {
  accountId: AccountId;
  recipes: Pick<FoodRecipes, 'listRecipes'>;
  prep: Pick<FoodPrep, 'listSteps'>;
  recipeId: Uuid;
  /** Shown when the recipe is not one of the owner's. */
  missing: ReactNode;
  onExit(): void;
}

type Loaded = { recipe: Recipe | null; steps: PrepStep[] };

export function KitchenModeScreen(props: KitchenModeScreenProps): ReactElement {
  const { accountId, recipes, prep, recipeId } = props;
  const read = useCallback(async () => {
    const [listed, steps] = await Promise.all([
      recipes.listRecipes({ accountId }),
      prep.listSteps({ accountId, recipeId }),
    ]);
    if (!listed.ok) return listed;
    if (!steps.ok) return steps;
    return ok<Loaded>({ recipe: listed.value.find((recipe) => recipe.id === recipeId) ?? null, steps: steps.value });
  }, [accountId, recipes, prep, recipeId]);
  const [load, reload] = useLoad<Loaded, { readonly kind: string }>(read);
  const [at, setAt] = useState(0);
  const timer = useStepTimer();
  const loaded = load.status === 'ready' ? load.value : null;
  const total = loaded?.steps.length ?? 0;
  // A reload can shorten the list under the open step.
  const index = Math.min(at, Math.max(0, total - 1));
  const step = loaded?.steps[index];
  useWakeLock(step !== undefined);
  useDocumentTitle(loaded?.recipe?.name ?? tPrep('food.kitchen.title'));

  if (loaded && !loaded.recipe) return <>{props.missing}</>;

  const go = (to: number) => {
    timer.stop();
    setAt(to);
  };
  const minutes = step?.minutes ?? null;
  const clock = (seconds: number) =>
    `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <div className="screen food">
      <Button variant="text" onPress={props.onExit}>
        {tPrep('food.kitchen.exit')}
      </Button>
      <h1 tabIndex={-1} className="screen__title">
        {loaded?.recipe?.name ?? tPrep('food.kitchen.title')}
      </h1>
      {load.status === 'loading' ? <LoadingState rows={4} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {loaded && total === 0 ? <EmptyState text={tPrep('food.kitchen.empty')} /> : null}
      {step ? (
        <>
          <div aria-live="polite">
            <p>{tPrep('food.kitchen.position', { n: String(index + 1), total: String(total) })}</p>
            <p className="food__step">{step.text}</p>
          </div>
          {minutes !== null && minutes > 0 ? (
            <>
              {timer.remaining === null ? null : timer.running ? (
                <p className="food__step">{tPrep('food.kitchen.timer.left', { time: clock(timer.remaining) })}</p>
              ) : null}
              {/* Announced once, when the time is up. */}
              <p role="status">{timer.remaining === 0 ? tPrep('food.kitchen.timer.done') : ''}</p>
              <Button
                variant="secondary"
                onPress={() => (timer.running ? timer.stop() : void timer.start(minutes * 60))}
              >
                {timer.running
                  ? tPrep('food.kitchen.timer.stop')
                  : tPrep('food.kitchen.timer.start', { n: String(minutes) })}
              </Button>
            </>
          ) : null}
          <Button variant="secondary" locked={index === 0} onPress={() => go(index - 1)}>
            {tPrep('food.kitchen.back')}
          </Button>
          <Button variant="primary" locked={index === total - 1} onPress={() => go(index + 1)}>
            {tPrep('food.kitchen.next')}
          </Button>
        </>
      ) : null}
    </div>
  );
}
