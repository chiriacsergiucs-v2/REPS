// The food screens mounted by route id (FLOW 12). Each case wraps its screen in a RouteGuard with its features; kept
// apart so domain work does not collide in App.tsx. Returns null for a route id this domain does not own. The screens
// are composed from the food public index (EN-3); their links are built here from the route constants (UI-D02), and
// the entry points of disabled features (copy F-032, energy only F-033) are not passed (ADR-015, RV3-025).
// This module is loaded on demand as its own route chunk (App.tsx, G-092); the context hook lives in context-food.ts so
// the journal (RT-05, in the start chunk) does not pull these screens in.
import { useEffect, type ComponentProps, type ComponentType, type ReactElement } from 'react';
import {
  AnalysisScreen,
  BudgetSection,
  EnergyOnlyScreen,
  FastingSection,
  FoodDayScreen,
  FoodEntryScreen,
  GoalProgress,
  GoalSection,
  GoalsScreen,
  LabelEntryScreen,
  MealIdeasLink,
  MealIdeasScreen,
  EntryDetailsFields,
  MealMovePanel,
  MealSlotPicker,
  MealSlotsSection,
  MealTargetLines,
  MealTargetsSection,
  NutrientFields,
  NutrientTotals,
  NutritionReportScreen,
  PersonalFoodsScreen,
  RoutineScreen,
  SaveMealLink,
  SavedMealScreen,
  StoryLink,
  StoryScreen,
  SuggestionsCard,
  foodBudget,
  foodMealSlots,
  foodMealTargets,
  foodPersonalFoods,
  foodServings,
  mealIdeasReads,
  foodRoutineItems,
  foodSavedMeals,
  foodSeriesReads,
  foodStorySettings,
  foodSuggestions,
  TargetProgress,
  TargetsSection,
  WaterSection,
  type LabelEntryMode,
  type ReportRows,
} from '../domains/food/index.ts';
import { parseUuid, type Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { FOOD_PATHS } from './routes-food.ts';
import { useFoodContext } from './context-food.ts';
import { NetCarbsSlot } from './net-carbs-slot.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { href, useRouter } from './router.tsx';

const dateParam = (raw: string | null): CivilDate | null => {
  const parsed = parseCivilDate(raw ?? '');
  return parsed.ok ? parsed.value : null;
};
const uuidParam = (raw: string | null | undefined): Uuid | null => {
  const parsed = parseUuid(raw ?? '');
  return parsed.ok ? parsed.value : null;
};

/** RT-06: `/mancare` opens today's day. */
function TodayRedirect(): null {
  const ctx = useFoodContext();
  useEffect(() => {
    if (ctx) ctx.nav.go(ctx.nav.day(ctx.today), { replace: true });
  }, [ctx]);
  return null;
}

/** The suggestions card bound to its adapter (F-031 Scheduled food suggestions, Task 197); undefined while F-031 is off. */
const SuggestionsSlot: ComponentType<Omit<ComponentProps<typeof SuggestionsCard>, 'suggestions'>> | undefined =
  __FEATURE_F_031__ ? (props) => <SuggestionsCard {...props} suggestions={foodSuggestions} /> : undefined;

/** The weekly budget section bound to its adapter (F-107, Task 213); undefined while F-107 is off. */
const BudgetSlot: ComponentType<Omit<ComponentProps<typeof BudgetSection>, 'budget'>> | undefined = __FEATURE_F_107__
  ? (props) => <BudgetSection {...props} budget={foodBudget} />
  : undefined;

/** The meal ideas entry of the day view (F-117, Task 315); undefined while F-117 or the goals route is off. */
const IdeasSlot:
  ComponentType<ComponentProps<typeof MealIdeasLink> extends infer P ? Omit<P & object, 'path'> : never> | undefined =
  __FEATURE_F_117__ && (__FEATURE_F_093__ || __FEATURE_F_095__)
    ? (props) => <MealIdeasLink {...props} path={(date) => `${FOOD_PATHS.ideas}?data=${date}`} />
    : undefined;

/** The share-as-image entry of the day view (F-137, Task 473); undefined while F-137 is off. */
const ShareSlot: ComponentType<{ date: CivilDate }> | undefined = __FEATURE_F_137__
  ? ({ date }) => <StoryLink href={href(`${FOOD_PATHS.story}?data=${date}`)} />
  : undefined;

/** The meal names of the day view bound to their adapter (F-124, Task 231); undefined while F-124 is off. */
const MealsSlot: ComponentType<Omit<ComponentProps<typeof MealSlotsSection>, 'mealSlots'>> | undefined =
  __FEATURE_F_124__ ? (props) => <MealSlotsSection {...props} mealSlots={foodMealSlots} /> : undefined;

/** The per-meal targets of the goals screen and the day view (F-106, Task 210); undefined while F-106 is off. */
const MealTargetsSlot:
  ComponentType<Omit<ComponentProps<typeof MealTargetsSection>, 'mealTargets' | 'mealSlots'>> | undefined =
  __FEATURE_F_106__
    ? (props) => <MealTargetsSection {...props} mealTargets={foodMealTargets} mealSlots={foodMealSlots} />
    : undefined;
const MealTargetSlot: ComponentType<Omit<ComponentProps<typeof MealTargetLines>, 'mealTargets'>> | undefined =
  __FEATURE_F_106__ ? (props) => <MealTargetLines {...props} mealTargets={foodMealTargets} /> : undefined;

/** The meal picker of an entry (F-103, Task 231); undefined while F-103 is off. */
const EntryMealSlot: ComponentType<Omit<ComponentProps<typeof MealSlotPicker>, 'mealSlots'>> | undefined =
  __FEATURE_F_103__ ? (props) => <MealSlotPicker {...props} mealSlots={foodMealSlots} /> : undefined;

/** The meal and time fields of the entry forms (Task 204); the meal follows F-103, the time F-036. */
const DetailsSlot:
  ComponentType<Omit<ComponentProps<typeof EntryDetailsFields>, 'mealSlots' | 'showTime'>> | undefined =
  __FEATURE_F_103__
    ? (props) => <EntryDetailsFields {...props} mealSlots={foodMealSlots} showTime={__FEATURE_F_036__} />
    : undefined;

function DayRoute({ date }: { date: string }): ReactElement | null {
  const ctx = useFoodContext();
  const day = dateParam(date);
  if (!day) return <NotFound />;
  if (!ctx) return null;
  return (
    <FoodDayScreen
      {...ctx}
      date={day}
      addItems={__FEATURE_F_033__ ? ['label', 'energyOnly'] : ['label']}
      canCopy={__FEATURE_F_032__}
      WaterSlot={__FEATURE_F_091__ ? WaterSection : undefined}
      FastingSlot={__FEATURE_F_092__ ? FastingSection : undefined}
      GoalSlot={__FEATURE_F_093__ ? GoalProgress : undefined}
      NutrientSlot={__FEATURE_F_094__ ? NutrientTotals : undefined}
      TargetSlot={__FEATURE_F_095__ ? TargetProgress : undefined}
      SaveMealSlot={__FEATURE_F_014__ ? SaveMealLink : undefined}
      IdeasSlot={IdeasSlot}
      ShareSlot={ShareSlot}
      SuggestionsSlot={SuggestionsSlot}
      NetCarbsSlot={__FEATURE_F_094__ ? NetCarbsSlot : undefined}
      MealsSlot={MealsSlot}
      MealTargetSlot={MealTargetSlot}
      MoveSlot={__FEATURE_F_103__ ? MealMovePanel : undefined}
      addToMeal={__FEATURE_F_038__}
    />
  );
}

function LabelRoute({ editId }: { editId?: string }): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  if (!ctx) return null;
  const query = new URLSearchParams(search);
  let mode: LabelEntryMode | null;
  if (editId !== undefined) {
    const id = uuidParam(editId);
    mode = id ? { kind: 'edit', entryId: id } : null;
  } else if (__FEATURE_F_032__ && query.has('copiaza')) {
    const id = uuidParam(query.get('copiaza'));
    mode = id ? { kind: 'copy', sourceId: id } : null;
  } else if (__FEATURE_F_033__ && query.has('inlocuieste')) {
    const id = uuidParam(query.get('inlocuieste'));
    mode = id ? { kind: 'replace', sourceId: id, date: dateParam(query.get('data')) } : null;
  } else mode = { kind: 'new', date: dateParam(query.get('data')) };
  if (!mode) return <NotFound />;
  return (
    <LabelEntryScreen
      {...ctx}
      mode={mode}
      NutrientsSlot={__FEATURE_F_094__ ? NutrientFields : undefined}
      DetailsSlot={DetailsSlot}
      mealSlotId={__FEATURE_F_038__ && mode.kind === 'new' ? uuidParam(query.get('masa')) : null}
    />
  );
}

function GoalsRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <GoalsScreen
      {...ctx}
      GoalSlot={__FEATURE_F_093__ ? GoalSection : undefined}
      TargetsSlot={__FEATURE_F_095__ ? TargetsSection : undefined}
      BudgetSlot={BudgetSlot}
      MealTargetsSlot={MealTargetsSlot}
    />
  );
}

function EnergyRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  if (!ctx) return null;
  const date = dateParam(new URLSearchParams(search).get('data'));
  return <EnergyOnlyScreen {...ctx} date={date} DetailsSlot={DetailsSlot} />;
}

/** RT-40 SCR-064 (Task 135): the report reads the owner's days through the series reads; the screen sends nothing. */
async function loadReport(
  from: CivilDate,
  to: CivilDate,
): ReturnType<ComponentProps<typeof NutritionReportScreen>['load']> {
  const [series, nutrients] = await Promise.all([
    foodSeriesReads.getDailySeries(from, to),
    foodSeriesReads.getNutrientSeries(from, to),
  ]);
  if (!series.ok) return series;
  if (!nutrients.ok) return nutrients;
  const rows: ReportRows = {
    totals: series.value.map((d) => d.totals),
    macros: series.value.map((d) => d.macros),
    nutrients: nutrients.value,
  };
  return { ok: true, value: rows };
}

function ReportRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return <NutritionReportScreen today={ctx.today} load={loadReport} />;
}

/** RT-42 SCR-066 (Task 149): the saved meals read and write through their adapter; the day opens on `?data=`. */
function MealsRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  if (!ctx) return null;
  const date = dateParam(new URLSearchParams(search).get('data')) ?? ctx.today;
  return <SavedMealScreen {...ctx} savedMeals={foodSavedMeals} date={date} />;
}

/** RT-43 SCR-067 (Task 154): the nutrient rows of the range from the owner-only view; the screen sends nothing. */
function AnalysisRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return <AnalysisScreen today={ctx.today} load={(from, to) => foodSeriesReads.getNutrientSeries(from, to)} />;
}

/** RT-44 SCR-068 (Task 197): the routine editor, opened on `?rutina=` from the card's "Editează". */
function RoutineRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  if (!ctx) return null;
  const itemId = uuidParam(new URLSearchParams(search).get('rutina'));
  return <RoutineScreen {...ctx} routineItems={foodRoutineItems} suggestions={foodSuggestions} itemId={itemId} />;
}

/** RT-49 SCR-072 (Task 141): the client's own foods read and write through their adapter; the serving controls follow F-030 (Task 194). */
function PersonalFoodsRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <PersonalFoodsScreen
      {...ctx}
      personalFoods={foodPersonalFoods}
      {...(__FEATURE_F_030__ ? { servings: foodServings } : {})}
    />
  );
}

/** RT-50 SCR-090 (Task 315): the ideas of the day opened on `?data=`; the screen sends nothing. */
function IdeasRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  if (!ctx) return null;
  const date = dateParam(new URLSearchParams(search).get('data')) ?? ctx.today;
  return <MealIdeasScreen {...ctx} mealIdeas={mealIdeasReads} date={date} />;
}

/** RT-73 SCR-114 (Task 473): the picture of the day opened on `?data=`; only the chosen field names are saved. */
function StoryRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  if (!ctx) return null;
  const date = dateParam(new URLSearchParams(search).get('data')) ?? ctx.today;
  return <StoryScreen key={date} {...ctx} storySettings={foodStorySettings} date={date} />;
}

function EntryRoute({ id }: { id: string }): ReactElement | null {
  const ctx = useFoodContext();
  const entryId = uuidParam(id);
  if (!entryId) return <NotFound />;
  if (!ctx) return null;
  return (
    <FoodEntryScreen
      {...ctx}
      entryId={entryId}
      canCopy={__FEATURE_F_032__}
      canRepeat={__FEATURE_F_032__}
      canReplace={__FEATURE_F_033__}
      MealSlot={EntryMealSlot}
    />
  );
}

export function foodScreen(routeId: string, params: Record<string, string>): ReactElement | null {
  // With every food feature off the whole body, and with it FOOD_PATHS, folds away (T-201).
  if (!(__FEATURE_F_014__ || __FEATURE_F_017__ || __FEATURE_F_032__ || __FEATURE_F_033__ || __FEATURE_F_099__))
    return null;
  switch (routeId) {
    case 'RT-06':
      return (
        <RouteGuard auth="signedIn" features={['F-017']}>
          <TodayRedirect />
        </RouteGuard>
      );
    case 'RT-07':
      return (
        <RouteGuard auth="signedIn" features={['F-017']}>
          <DayRoute date={params.data ?? ''} />
        </RouteGuard>
      );
    case 'RT-08':
      return (
        <RouteGuard auth="signedIn" features={['F-014']}>
          <LabelRoute />
        </RouteGuard>
      );
    case 'RT-09':
      return (
        <RouteGuard auth="signedIn" features={['F-033']}>
          <EnergyRoute />
        </RouteGuard>
      );
    case 'RT-32':
      return (
        <RouteGuard auth="signedIn" features={__FEATURE_F_093__ ? ['F-093'] : ['F-095']}>
          <GoalsRoute />
        </RouteGuard>
      );
    case 'RT-40':
      return (
        <RouteGuard auth="signedIn" features={['F-017']}>
          <ReportRoute />
        </RouteGuard>
      );
    case 'RT-42':
      return __FEATURE_F_017__ ? (
        <RouteGuard auth="signedIn" features={['F-017']}>
          <MealsRoute />
        </RouteGuard>
      ) : null;
    case 'RT-43':
      return __FEATURE_F_017__ && __FEATURE_F_094__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-094']}>
          <AnalysisRoute />
        </RouteGuard>
      ) : null;
    case 'RT-44':
      return __FEATURE_F_031__ ? (
        <RouteGuard auth="signedIn" features={['F-031']}>
          <RoutineRoute />
        </RouteGuard>
      ) : null;
    case 'RT-49':
      return __FEATURE_F_099__ ? (
        <RouteGuard auth="signedIn" features={['F-099']}>
          <PersonalFoodsRoute />
        </RouteGuard>
      ) : null;
    case 'RT-50':
      return __FEATURE_F_117__ && __FEATURE_F_017__ && (__FEATURE_F_093__ || __FEATURE_F_095__) ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-117']}>
          <IdeasRoute />
        </RouteGuard>
      ) : null;
    case 'RT-73':
      return __FEATURE_F_137__ && __FEATURE_F_017__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-137']}>
          <StoryRoute />
        </RouteGuard>
      ) : null;
    case 'RT-10':
      return (
        <RouteGuard auth="signedIn" features={['F-017']}>
          <EntryRoute id={params.id ?? ''} />
        </RouteGuard>
      );
    case 'RT-11':
      return (
        <RouteGuard auth="signedIn" features={['F-014']}>
          <LabelRoute editId={params.id ?? ''} />
        </RouteGuard>
      );
    default:
      return null;
  }
}

/** The lazily loaded food route (App.tsx, G-092): the screen of a food route id, SCR-003 otherwise. */
export function FoodRoute({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement {
  return foodScreen(routeId, params) ?? <NotFound />;
}
