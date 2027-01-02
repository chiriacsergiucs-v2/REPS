// SCR-100 Kitchen mode (Task 183, PT-244; F-127; drawing UI-176): one step of a recipe at a time in large type, back and
// next, and a timer for a step with minutes. The screen stays on while the steps are shown, where the browser allows it;
// nothing says it does, since the lock may be refused (Task 182). One timer: it runs on
// across steps, names its step elsewhere, and ends with the rest timer's vibration and tone.
// Not shown from the drawing: the ingredients of a step (no data links them to it).
import { useCallback, useState, type ReactElement, type ReactNode, useRef, useEffect } from 'react';
import { tPrep } from '@reps/i18n/food-prep';
import type { FoodPrep, FoodRecipes, PrepStep, Recipe } from '@reps/domain-food';
import { clockText } from '@reps/domain-food/model';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import {
  Button,
  EmptyState,
  LoadingState,
  readFailureText,
  ReadError,
  useDocumentTitle,
  useFocusWhenLost,
  useLoad,
} from '../../../ui-kit/index.ts';
import { prepareEndSound, signalEnd } from '../../../platform/end-signal.ts';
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
  // The step (from 1) the timer was started on.
  const [timed, setTimed] = useState(0);
  // One signal per end; `signaled` keeps a later render from repeating it.
  const signaled = useRef<number | null>(null);
  const endedAt = timer.endedAt;
  useEffect(() => {
    if (endedAt === null || signaled.current === endedAt) return;
    signaled.current = endedAt;
    signalEnd(endedAt);
  }, [endedAt]);
  const loaded = load.status === 'ready' ? load.value : null;
  const total = loaded?.steps.length ?? 0;
  // A reload can shorten the list under the open step.
  const index = Math.min(at, Math.max(0, total - 1));
  const step = loaded?.steps[index];
  useWakeLock(step !== undefined);
  useDocumentTitle(loaded?.recipe?.name ?? tPrep('food.kitchen.title'));
  // A stop on a step with no timer of its own removes the button that had the focus.
  const heading = useRef<HTMLHeadingElement>(null);
  const offered = timer.running || (step?.minutes ?? 0) > 0;
  useFocusWhenLost(timer.running, () => (offered ? null : heading.current));

  if (loaded && !loaded.recipe) return <>{props.missing}</>;

  const minutes = step?.minutes ?? null;
  const own = timed === index + 1;
  const stepNumber = String(timed);
  const left = timer.running && timer.remaining !== null ? clockText(timer.remaining) : null;
  // One timer: a second start would silently replace another step's countdown, so it is offered once that one stops.
  const startable = minutes !== null && minutes > 0 && !timer.running;

  return (
    <div className="screen food">
      <Button variant="text" onPress={props.onExit}>
        {tPrep('food.kitchen.exit')}
      </Button>
      <h1 ref={heading} tabIndex={-1} className="screen__title">
        {loaded?.recipe?.name ?? tPrep('food.kitchen.title')}
      </h1>
      {load.status === 'loading' ? <LoadingState rows={4} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {loaded && total === 0 ? <EmptyState text={tPrep('food.kitchen.empty')} /> : null}
      {step ? (
        <>
          <div className="card food__kitchen-step" aria-live="polite">
            <p>{tPrep('food.kitchen.position', { n: String(index + 1), total: String(total) })}</p>
            <p className="food__step">{step.text}</p>
          </div>
          {left === null ? null : (
            <p className="food__step">
              {own
                ? tPrep('food.kitchen.timer.left', { time: left })
                : tPrep('food.kitchen.timer.stepLeft', { n: stepNumber, time: left })}
            </p>
          )}
          {/* Announced once, when the time is up. */}
          <p role="status">
            {timer.remaining !== 0
              ? ''
              : own
                ? tPrep('food.kitchen.timer.done')
                : tPrep('food.kitchen.timer.stepDone', { n: stepNumber })}
          </p>
          {/* One slot for start and stop, so the focused button stays when it switches. */}
          <div className="food__kitchen-actions">
            {timer.running || startable ? (
              <Button
                variant="secondary"
                onPress={() => {
                  if (timer.running) return timer.stop();
                  if (minutes === null) return;
                  prepareEndSound();
                  if (timer.start(minutes * 60)) setTimed(index + 1);
                }}
              >
                {timer.running
                  ? tPrep('food.kitchen.timer.stop')
                  : tPrep('food.kitchen.timer.start', { n: String(minutes) })}
              </Button>
            ) : null}
            <Button variant="secondary" locked={index === 0} onPress={() => setAt(index - 1)}>
              {tPrep('food.kitchen.back')}
            </Button>
            <Button variant="primary" locked={index === total - 1} onPress={() => setAt(index + 1)}>
              {tPrep('food.kitchen.next')}
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
