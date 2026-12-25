// Test catch-up for Task 789 (T-204), the row of planning/test-gaps.md: the food screens that map a failed command
// themselves show the shared text of `baseCommandMessage` for the errors every write shares. Each component is rendered
// directly with a fake whose write fails; no request leaves.
import { render, screen, type RenderResult } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ReactElement } from 'react';
import { clearPendingStore } from '@reps/backend';
import { t, type MessageKey } from '@reps/i18n';
import { tMeals } from '@reps/i18n/w1food';
import type {
  FoodMealSlots,
  FoodPersonalFoods,
  FoodRoutineItems,
  FoodSavedMeals,
  FoodServings,
  FoodSuggestions,
  PersonalFood,
} from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import { FastingSection, TargetsSection, WaterSection } from '../../../apps/web/src/domains/food/index.ts';
import { GoalForm } from '../../../apps/web/src/domains/food/ui/GoalForm.tsx';
import { MealSlotsSection } from '../../../apps/web/src/domains/food/ui/MealSlotsSection.tsx';
import { PersonalFoodsScreen } from '../../../apps/web/src/domains/food/ui/PersonalFoodsScreen.tsx';
import { RoutineScreen } from '../../../apps/web/src/domains/food/ui/RoutineScreen.tsx';
import { SavedMealScreen } from '../../../apps/web/src/domains/food/ui/SavedMealScreen.tsx';
import { ServingControls } from '../../../apps/web/src/domains/food/ui/ServingControls.tsx';
import { SuggestionsCard } from '../../../apps/web/src/domains/food/ui/SuggestionsCard.tsx';
import type { FoodContext } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { ToastProvider } from '../../../apps/web/src/ui-kit/index.ts';
import { fakeFood, OWNER } from '../../find-it/fakes/food.ts';

const DAY = '2026-12-08' as CivilDate;
type Failure = { kind: 'consent_required' | 'unauthenticated' | 'unconfirmed' };
const SHARED: ReadonlyArray<[Failure['kind'], MessageKey]> = [
  ['consent_required', 'consent.required'],
  ['unauthenticated', 'auth.expired'],
  ['unconfirmed', 'food.form.unconfirmed'],
];

const refused = (kind: Failure['kind']) => vi.fn(async () => ({ ok: false as const, error: { kind } }));
const answered = <T,>(value: T) => vi.fn(async () => ({ ok: true as const, value }));

function context(data = fakeFood()): FoodContext {
  return {
    data,
    accountId: OWNER,
    nav: {
      day: (d) => `/mancare/${d}`,
      entry: (id) => `/mancare/intrare/${id}`,
      edit: (id) => `/mancare/intrare/${id}/editeaza`,
      add: () => '/mancare/adauga',
      energy: () => '/mancare/energie',
      search: () => '',
      scan: () => '',
      meals: () => '/mancare/mese',
      routines: () => '/mancare/rutine',
      goals: () => '/mancare/obiective',
      href: (path) => path,
      go: () => undefined,
      back: () => undefined,
    },
    today: DAY,
    zone: 'Europe/Bucharest' as IanaZone,
    online: true,
    now: () => '2026-12-08T10:00:00.000Z' as Instant,
  };
}

const food: PersonalFood = {
  id: 'f1' as Uuid,
  clientId: OWNER,
  name: 'Ovăz',
  basis: 'per_100_g',
  energyUnit: 'kcal',
  energyValue: '380' as Decimal,
  proteinPerBasis: null,
  fatPerBasis: null,
  carbohydratePerBasis: null,
  revision: 1,
} as unknown as PersonalFood;

const item = {
  id: 'r1' as Uuid,
  foodName: 'Terci',
  labelEnergyValue: '100' as Decimal,
  energyUnit: 'kcal' as const,
  basis: 'per_serving' as const,
  preparationState: 'not_stated' as const,
  portionQuantity: '1' as Decimal,
  weekdays: [1, 2, 3, 4, 5, 6, 7] as (1 | 2 | 3 | 4 | 5 | 6 | 7)[],
  active: true,
  revision: 1,
};

type Screen = { name: string; element(kind: Failure['kind']): ReactElement; act(user: UserEvent): Promise<void> };

const press = async (user: UserEvent, name: string) => user.click(await screen.findByRole('button', { name }));

const SCREENS: ReadonlyArray<Screen> = [
  {
    name: 'WaterSection',
    element: (kind) => {
      const data = fakeFood();
      data.saveWaterEntry = refused(kind);
      return <WaterSection {...context(data)} date={DAY} />;
    },
    act: (user) => press(user, t('food.water.quick', { ml: '250' })),
  },
  {
    name: 'TargetsSection',
    element: (kind) => {
      const data = fakeFood();
      data.saveNutrientTarget = refused(kind);
      return <TargetsSection {...context(data)} />;
    },
    act: async (user) => {
      await user.click(await screen.findByRole('radio', { name: t('food.nutrient.fibre') }));
      await user.type(screen.getByLabelText(t('food.targets.amount')), '30');
      await press(user, t('food.targets.add'));
    },
  },
  {
    name: 'FastingSection',
    element: (kind) => {
      const data = fakeFood();
      data.startFast = refused(kind);
      return <FastingSection {...context(data)} />;
    },
    act: (user) => press(user, t('food.fasting.start')),
  },
  {
    name: 'GoalForm',
    element: (kind) => (
      <GoalForm
        defaultFrom={DAY}
        submitLabel={t('food.goals.save')}
        savedText={t('food.goals.saved')}
        online
        onSave={async () => ({ kind })}
      />
    ),
    act: async (user) => {
      await user.type(screen.getByLabelText(t('food.goals.energy')), '2000');
      await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
      await press(user, t('food.goals.save'));
    },
  },
  {
    name: 'PersonalFoodsScreen',
    element: (kind) => {
      const personalFoods: FoodPersonalFoods = {
        listPersonalFoods: answered([]),
        savePersonalFood: refused(kind),
      } as unknown as FoodPersonalFoods;
      return <PersonalFoodsScreen {...context()} personalFoods={personalFoods} />;
    },
    act: async (user) => {
      await user.type(await screen.findByLabelText(t('food.personal.name')), 'Ovăz');
      await user.click(screen.getByRole('radio', { name: t('food.basis.per100g') }));
      await user.type(screen.getByLabelText(t('food.personal.energyValue')), '380');
      await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
      await press(user, t('food.personal.save'));
    },
  },
  {
    name: 'ServingControls',
    element: (kind) => (
      <ServingControls
        food={food}
        servings={{ listServings: answered([]), saveServing: refused(kind) } as unknown as FoodServings}
        list={[]}
        accountId={OWNER}
        online
        onSaved={() => undefined}
        renderLog={() => null}
      />
    ),
    act: async (user) => {
      await user.type(screen.getByLabelText(t('food.serving.name')), 'cană');
      await user.type(screen.getByLabelText(t('food.serving.grams')), '40');
      await press(user, t('a11y.itemAction', { action: t('food.serving.save'), item: food.name }));
    },
  },
  {
    name: 'RoutineScreen',
    element: (kind) => (
      <RoutineScreen
        {...context()}
        itemId={'r1' as Uuid}
        suggestions={{ getRoutineSources: answered({ items: [item], states: [] }) } as unknown as FoodSuggestions}
        routineItems={{ saveRoutineItem: refused(kind) } as unknown as FoodRoutineItems}
      />
    ),
    act: (user) => press(user, t('action.save')),
  },
  {
    name: 'SavedMealScreen',
    element: (kind) => (
      <SavedMealScreen
        {...context()}
        date={DAY}
        savedMeals={
          {
            listSavedMeals: answered([{ id: 'm1', name: 'Mic dejun', lines: [] }]),
            logSavedMeal: refused(kind),
          } as unknown as FoodSavedMeals
        }
      />
    ),
    act: (user) => press(user, t('food.savedMeal.log', { name: 'Mic dejun' })),
  },
  {
    name: 'SuggestionsCard',
    element: (kind) => (
      <SuggestionsCard
        {...context()}
        date={DAY}
        reloadKey={0}
        onChanged={() => undefined}
        suggestions={
          {
            getRoutineSources: answered({ items: [item], states: [] }),
            confirmSuggestion: refused(kind),
          } as unknown as FoodSuggestions
        }
      />
    ),
    act: (user) => press(user, t('food.suggestions.confirm', { name: 'Terci' })),
  },
  {
    name: 'MealSlotsSection',
    element: (kind) => (
      <MealSlotsSection
        {...context()}
        onSlots={() => undefined}
        mealSlots={
          {
            listMealSlots: answered([{ id: 's1', label: 'Mic dejun', position: 1, revision: 1 }]),
            saveMealSlots: refused(kind),
          } as unknown as FoodMealSlots
        }
      />
    ),
    act: async (user) => {
      await press(user, tMeals('food.meals.rename'));
      await press(user, tMeals('food.meals.renameSave'));
    },
  },
];

const mount = (element: ReactElement): RenderResult => render(<ToastProvider routeKey="x">{element}</ToastProvider>);

beforeEach(() => clearPendingStore());
afterEach(() => vi.restoreAllMocks());

describe.each(SCREENS)('Task 789 T-204 $name', ({ element, act }) => {
  test.each(SHARED)('a write refused as %s shows the shared food text', async (kind, key) => {
    const user = userEvent.setup();
    mount(element(kind));
    await act(user);
    expect(await screen.findByText(t(key))).toBeTruthy();
    expect(screen.queryByText(t('error.generic'))).toBeNull();
  });
});
