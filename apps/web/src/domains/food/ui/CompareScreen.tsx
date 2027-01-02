// SCR-074 Compare foods (Task 261, F-101; Question 117): two foods side by side, per 100 g, from the catalog search or
// the owner's own foods. No ranking and no advice; an unknown value reads "necunoscut", never 0 (BR-008). A personal
// food is offered only when its values are per 100 g (nothing is converted); its energy in kJ reads unknown.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { COMPARED_FIELDS, type ComparedField, type CatalogReads, type FoodPersonalFoods } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tFoodExtras } from '@reps/i18n/food-extras';
import { COMPARED_LABEL, ownFood, type ChosenFood as Chosen } from '@reps/app-core/food-compare';
import type { AccountId } from '@reps/shared/ids';
import {
  BackControl,
  Button,
  EmptyState,
  LoadingState,
  readFailureText,
  useLoad,
  ReadError,
} from '../../../ui-kit/index.ts';
import { CatalogSearch } from './CatalogSearch.tsx';
import { decimalText, type FoodContext } from './shared.ts';
import './food.css';

export interface CompareScreenProps extends FoodContext {
  reads: Pick<CatalogReads, 'searchCatalog'>;
  /** The owner's own foods; undefined while F-099 is off. */
  personalFoods?: Pick<FoodPersonalFoods, 'listPersonalFoods'> | undefined;
}

function OwnFoods(props: {
  personalFoods: Pick<FoodPersonalFoods, 'listPersonalFoods'>;
  accountId: AccountId;
  onPick(food: Chosen): void;
}): ReactElement {
  const { personalFoods, accountId, onPick } = props;
  const read = useCallback(() => personalFoods.listPersonalFoods({ accountId }), [personalFoods, accountId]);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingState rows={2} />;
  if (load.status === 'error') {
    return <ReadError text={readFailureText(load.error)} onRetry={reload} />;
  }
  const foods = load.value.filter((food) => food.basis === 'per_100_g');
  if (foods.length === 0) return <EmptyState text={tFoodMarks('food.compare.ownNone')} />;
  return (
    <ul className="food__list" aria-label={tFoodMarks('food.compare.own')}>
      {foods.map((food) => (
        <li key={food.id}>
          <Button variant="text" onPress={() => onPick(ownFood(food))}>
            {food.name}
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function CompareScreen(props: CompareScreenProps): ReactElement {
  const { reads, personalFoods, accountId, nav, today } = props;
  const [chosen, setChosen] = useState<readonly [Chosen | null, Chosen | null]>([null, null]);
  const [picking, setPicking] = useState<0 | 1 | null>(null);

  const pickerRef = useRef<HTMLHeadingElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const slot = useRef<0 | 1 | null>(null);
  // The pressed control goes away on each step: focus the picker's heading, then the button of the slot it filled.
  useEffect(() => {
    if (picking !== null) {
      slot.current = picking;
      pickerRef.current?.focus();
    } else if (slot.current !== null) {
      actionsRef.current?.querySelectorAll('button')[slot.current]?.focus();
    }
  }, [picking]);

  // While picking, one history entry is pushed (as a dialog does), so the system Back closes the picker and keeps the
  // chosen foods.
  const open = picking !== null;
  useEffect(() => {
    if (!open) return;
    const marked = () => Boolean((window.history.state as { repsPick?: boolean } | null)?.repsPick);
    window.history.pushState({ ...(window.history.state as object | null), repsPick: true }, '');
    const onPop = () => {
      if (!marked()) setPicking(null);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (marked()) window.history.back();
    };
  }, [open]);

  useEffect(() => {
    document.title = `${tFoodMarks('food.compare.title')} · ${t('shell.wordmark')}`;
  }, []);

  const pick = (food: Chosen) => {
    setChosen(([first, second]) => (picking === 0 ? [food, second] : [first, food]));
    setPicking(null);
  };
  const value = (food: Chosen | null, field: ComparedField): string => {
    const raw = food?.[field] ?? null;
    if (raw === null) return food ? t('nutrient.unknown') : tFoodMarks('food.compare.notChosen');
    return tFoodMarks(field === 'energyKcalPer100g' ? 'food.compare.kcal' : 'food.compare.grams', {
      amount: decimalText(raw),
    });
  };

  // Only a catalog food has a category (possibly null); its source asks to be credited beside the values.
  const fromCatalog = chosen.some((food) => food?.category !== undefined);

  return (
    <div className="screen food">
      <BackControl
        label={t('action.back')}
        onPress={() => (picking === null ? nav.back(nav.day(today)) : setPicking(null))}
      />
      <h1 tabIndex={-1} className="screen__title">
        {tFoodMarks('food.compare.title')}
      </h1>
      {picking === null ? (
        <>
          <p>{tFoodMarks('food.compare.hint')}</p>
          {chosen[0] || chosen[1] ? (
            <div className="card food__compare-card">
              <table className="food__compare">
                <caption>{tFoodMarks('food.compare.per100g')}</caption>
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="visually-hidden">{tFoodMarks('food.compare.food')}</span>
                    </th>
                    {chosen.map((food, index) => (
                      <th key={index} scope="col">
                        {food?.name ?? tFoodMarks('food.compare.notChosen')}
                        {food?.category ? (
                          <>
                            <br />
                            <span className="food__meta">{tFoodExtras(`food.category.${food.category}`)}</span>
                          </>
                        ) : null}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARED_FIELDS.map((field) => (
                    <tr key={field}>
                      <th scope="row">{tFoodMarks(COMPARED_LABEL[field])}</th>
                      <td>{value(chosen[0], field)}</td>
                      <td>{value(chosen[1], field)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {fromCatalog ? <p className="food__notice">{t('food.catalog.attribution')}</p> : null}
          <div ref={actionsRef} className="btn-group food__compare-actions">
            <Button variant="secondary" onPress={() => setPicking(0)}>
              {tFoodMarks(chosen[0] ? 'food.compare.changeFirst' : 'food.compare.chooseFirst')}
            </Button>
            <Button variant="secondary" onPress={() => setPicking(1)}>
              {tFoodMarks(chosen[1] ? 'food.compare.changeSecond' : 'food.compare.chooseSecond')}
            </Button>
          </div>
        </>
      ) : (
        <>
          <h2 ref={pickerRef} tabIndex={-1} className="food__section-title">
            {tFoodMarks(picking === 0 ? 'food.compare.chooseFirst' : 'food.compare.chooseSecond')}
          </h2>
          <CatalogSearch reads={reads} onPick={pick} />
          {personalFoods ? (
            <>
              <h2 className="food__section-title">{tFoodMarks('food.compare.own')}</h2>
              <OwnFoods personalFoods={personalFoods} accountId={accountId} onPick={pick} />
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
