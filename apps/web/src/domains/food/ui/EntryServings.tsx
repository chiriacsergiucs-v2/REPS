// The measured servings of the own food a logged entry was made from (Watercolor entry detail; F-030): the same controls
// as on Alimente proprii. Nothing shows once that food is deleted.
import { useCallback, useState, type ReactElement } from 'react';
import type { FoodPersonalFoods, FoodServings } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { LoadingState, ReadError, readFailureText, useLoad } from '../../../ui-kit/index.ts';
import { LogServing, personalLogSource } from './LogAmount.tsx';
import { ServingControls } from './ServingControls.tsx';
import type { FoodContext } from './shared.ts';
import './food.css';

export function EntryServings(
  props: FoodContext & { foodId: Uuid; personalFoods: FoodPersonalFoods; servings: FoodServings },
): ReactElement | null {
  const { foodId, personalFoods, servings, accountId, online } = props;
  const [attempt, setAttempt] = useState(0);
  const read = useCallback(async () => {
    void attempt; // a saved serving reads the list again
    const [foods, rows] = await Promise.all([
      personalFoods.listPersonalFoods({ accountId }),
      servings.listServings({ accountId }),
    ]);
    if (!foods.ok) return foods;
    if (!rows.ok) return rows;
    return {
      ok: true as const,
      value: {
        food: foods.value.find((food) => food.id === foodId),
        rows: rows.value.filter((row) => row.foodId === foodId),
      },
    };
  }, [personalFoods, servings, accountId, foodId, attempt]);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingState rows={2} />;
  if (load.status === 'error') return <ReadError text={readFailureText(load.error)} onRetry={reload} />;
  const { food, rows } = load.value;
  if (!food) return null;
  return (
    <section className="card">
      <ServingControls
        food={food}
        servings={servings}
        list={rows}
        accountId={accountId}
        online={online}
        onSaved={() => setAttempt((n) => n + 1)}
        renderLog={(serving) => <LogServing source={personalLogSource(food)} serving={serving} ctx={props} />}
      />
    </section>
  );
}
