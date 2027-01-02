// The food screens mounted by route id (FLOW 12). Each case wraps its screen in a RouteGuard with its features; kept
// apart so domain work does not collide in App.tsx. Returns null for a route id this domain does not own. The screens
// are composed from the food public index (EN-3); their links are built here from the route constants (UI-D02), and
// the entry points of disabled features (copy F-032, energy only F-033) are not passed (ADR-015, RV3-025).
// This module is loaded on demand as its own route chunk (App.tsx, G-092); the context hook lives in context-food.ts so
// the journal (RT-05, in the start chunk) does not pull these screens in.
import { NO_TIME_COST, timeCostLimits, type TimeCostChoice } from '@reps/app-core/time-cost';
import { tGrocery } from '@reps/i18n/food-grocery';
import { tPlan } from '@reps/i18n/food-plan';
import { tPrep } from '@reps/i18n/food-prep';
import { shareLinkData } from '@reps/domain-discovery';
import { ShareLinkPanel } from '../domains/discovery/widgets.ts';
import { DISCOVERY_PATHS } from './routes-discovery.ts';
import { tRecipe } from '@reps/i18n/food-recipe';
import { backendScheduleServer } from '@reps/domain-strength';
import { readTrainingWeek } from './training-aware-plan.ts';
import { t } from '@reps/i18n';
import { useEffect, useState, type ComponentProps, type ComponentType, type ReactElement } from 'react';
import {
  AnalysisScreen,
  BarcodeScanScreen,
  BudgetSection,
  CatalogSearch,
  CatalogSearchScreen,
  catalogReads,
  CompareScreen,
  EntryFavourite,
  foodFavourites,
  foodRatings,
  foodRecent,
  RatingControl,
  RecentEntries,
  EntryServings,
  MyFoodsTab,
  type CatalogFavourites,
  type FoodContext,
  type FoodReference,
  EnergyOnlyScreen,
  foodTemplates,
  ReceivedTemplatesScreen,
  TrainerTemplatesScreen,
  FastingSection,
  DayReviewToggle,
  foodDayReviews,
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
  DayReference,
  NutritionReportScreen,
  PersonalFoodsScreen,
  RecipeListScreen,
  RecipeLibraryScreen,
  TimeCostFilters,
  foodLibrary,
  RecipeBuilderScreen,
  RecipeTabs,
  GroceryScreen,
  PlanBuilderScreen,
  PlanReviewScreen,
  PlanTemplatesScreen,
  PlanScreen,
  type PlanBuilderScreenProps,
  RecipeScreen,
  RecipeLinkScreen,
  RecipeSourceLinks,
  RecipeStepsEditor,
  KitchenModeScreen,
  PrepSessionScreen,
  foodPrep,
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
  foodGrocery,
  foodPlanDiary,
  foodPlans,
  foodPlanTemplates,
  foodRecipes,
  foodServings,
  mealIdeasReads,
  foodRoutineItems,
  foodSavedMeals,
  foodSeriesReads,
  foodStorySettings,
  foodSuggestions,
  TargetProgress,
  TargetsSection,
  TrendsLink,
  TrendsScreen,
  WaterSection,
  type CatalogProduct,
  type LabelEntryMode,
  type MyTabProps,
  type ReportRows,
} from '../domains/food/index.ts';
import { parseUuid, type Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { ListRow, LoadingState, ReadError, readFailureText } from '../ui-kit/index.ts';
import { FOOD_PATHS, TEMPLATES_PATH } from './routes-food.ts';
import { TAB_PARAM } from './routes.ts';

const RANGE_PARAM = 'zile';
import { useFoodContext } from './context-food.ts';
import { useClients } from './use-clients.ts';
import { NetCarbsSlot } from './net-carbs-slot.tsx';
import { WithBack } from './BackButton.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { href, useRouter, useBack } from './router.tsx';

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

/** The long-term trends entry of the day view (F-125, Task 133); undefined while F-125 is off. */
const TrendsSlot: ComponentType | undefined = __FEATURE_F_125__
  ? () => <TrendsLink href={href(FOOD_PATHS.trends)} />
  : undefined;

/** The weekly meal plan entry of the day view (F-109); undefined while F-109 is off. */
const PlanSlot: ComponentType | undefined = __FEATURE_F_109__
  ? () => (
      <a className="link link--standalone" href={href(FOOD_PATHS.plan)}>
        {tPlan('food.plan.title')}
      </a>
    )
  : undefined;

/** The own foods entry of the day view (F-099); undefined while F-099 is off. */
const OwnFoodsSlot: ComponentType | undefined = __FEATURE_F_099__
  ? () => (
      <a className="link link--standalone" href={href(FOOD_PATHS.personalFoods)}>
        {t('food.personal.title')}
      </a>
    )
  : undefined;

/** The nutrition report entry of the day view (SCR-064, F-017, which the day itself needs). */
const ReportSlot: ComponentType = () => (
  <a className="link link--standalone" href={href(FOOD_PATHS.report)}>
    {t('food.report.title')}
  </a>
);

/** The nutrient analysis entry of the day view (SCR-067); undefined while F-094 is off. */
const AnalysisSlot: ComponentType | undefined = __FEATURE_F_094__
  ? () => (
      <a className="link link--standalone" href={href(FOOD_PATHS.analysis)}>
        {t('food.analysis.title')}
      </a>
    )
  : undefined;

/** The reviewed mark of the day view bound to its adapter (F-039, Task 234); undefined while F-039 is off. */
const ReviewSlot: ComponentType<Omit<ComponentProps<typeof DayReviewToggle>, 'reviews'>> | undefined = __FEATURE_F_039__
  ? (props) => <DayReviewToggle {...props} reviews={foodDayReviews} />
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

/** The favourite stars of the catalog search and of a logged food (Task 259); off while F-008 is off. */
const favouritesOf = (ctx: { accountId: CatalogFavourites['accountId']; online: boolean }) =>
  __FEATURE_F_008__ ? { favourites: foodFavourites, accountId: ctx.accountId, online: ctx.online } : undefined;
const FavouriteSlot: ComponentType<FoodContext & { reference: FoodReference; name: string }> | undefined =
  __FEATURE_F_008__ ? (props) => <EntryFavourite {...props} favourites={foodFavourites} /> : undefined;
const RatingSlot: ComponentType<FoodContext & { reference: FoodReference }> | undefined = __FEATURE_F_104__
  ? (props) => <RatingControl {...props} ratings={foodRatings} />
  : undefined;

/** The search tab of the add screen (Task 263): catalog search, so also behind F-005. */
const SearchTab: ComponentType<{ onPick(product: CatalogProduct): void }> | undefined =
  __FEATURE_F_102__ && __FEATURE_F_005__
    ? function AddSearchTab({ onPick }) {
        const ctx = useFoodContext();
        if (!ctx) return null;
        return <CatalogSearch reads={catalogReads} onPick={onPick} marks={favouritesOf(ctx)} />;
      }
    : undefined;
/** The recent tab: a choice opens the copy form, so also behind F-032. */
const RecentTab: ComponentType<{ date: CivilDate | null; meal: Uuid | null }> | undefined =
  __FEATURE_F_102__ && __FEATURE_F_032__
    ? function AddRecentTab({ date, meal }) {
        const ctx = useFoodContext();
        if (!ctx) return null;
        return (
          <RecentEntries
            recent={foodRecent}
            onPick={(entry) =>
              ctx.nav.go(ctx.nav.add({ copy: entry.id, ...(date ? { date } : {}), ...(meal ? { meal } : {}) }))
            }
          />
        );
      }
    : undefined;

/** The favourite and own-food tabs of the add screen (Watercolor design). */
const myTab = (kind: 'favorite' | 'own'): ComponentType<MyTabProps> =>
  function AddMyTab({ date, meal, onPick }) {
    const ctx = useFoodContext();
    if (!ctx) return null;
    return (
      <MyFoodsTab
        {...ctx}
        today={date ?? ctx.today}
        kind={kind}
        meal={meal}
        onPick={onPick}
        {...(__FEATURE_F_099__ ? { personalFoods: foodPersonalFoods } : {})}
        {...(__FEATURE_F_008__ ? { favourites: foodFavourites } : {})}
      />
    );
  };
const FavoriteTab = __FEATURE_F_102__ && __FEATURE_F_008__ ? myTab('favorite') : undefined;
const OwnTab = __FEATURE_F_102__ && __FEATURE_F_099__ ? myTab('own') : undefined;

const EntryServingsSlot: ComponentType<FoodContext & { foodId: Uuid }> | undefined =
  __FEATURE_F_030__ && __FEATURE_F_099__
    ? (props) => <EntryServings {...props} personalFoods={foodPersonalFoods} servings={foodServings} />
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
      addItems={[
        ...(__FEATURE_F_005__ && __FEATURE_F_014__ ? (['search'] as const) : []),
        ...(__FEATURE_F_015__ && __FEATURE_F_005__ && __FEATURE_F_014__ ? (['scan'] as const) : []),
        'label',
        ...(__FEATURE_F_033__ ? (['energyOnly'] as const) : []),
      ]}
      canCopy={__FEATURE_F_032__}
      WaterSlot={__FEATURE_F_091__ ? WaterSection : undefined}
      FastingSlot={__FEATURE_F_092__ ? FastingSection : undefined}
      GoalSlot={__FEATURE_F_093__ ? GoalProgress : undefined}
      NutrientSlot={__FEATURE_F_094__ ? NutrientTotals : undefined}
      ReferenceSlot={__FEATURE_F_094__ ? DayReference : undefined}
      TargetSlot={__FEATURE_F_095__ ? TargetProgress : undefined}
      SaveMealSlot={__FEATURE_F_014__ ? SaveMealLink : undefined}
      IdeasSlot={IdeasSlot}
      ShareSlot={ShareSlot}
      TrendsSlot={TrendsSlot}
      PlanSlot={PlanSlot}
      OwnFoodsSlot={OwnFoodsSlot}
      ReportSlot={ReportSlot}
      AnalysisSlot={AnalysisSlot}
      SuggestionsSlot={SuggestionsSlot}
      NetCarbsSlot={__FEATURE_F_094__ ? NetCarbsSlot : undefined}
      MealsSlot={MealsSlot}
      MealTargetSlot={MealTargetSlot}
      MoveSlot={__FEATURE_F_103__ ? MealMovePanel : undefined}
      addToMeal={__FEATURE_F_038__}
      ReviewSlot={ReviewSlot}
    />
  );
}

function LabelRoute({ editId }: { editId?: string }): ReactElement | null {
  const ctx = useFoodContext();
  const { path, search, navigate } = useRouter();
  const copied = new URLSearchParams(search).get('copiaza');
  // A recent entry picked on the add screen changes only the query, so the shell does not move the focus.
  useEffect(() => {
    if (copied) document.querySelector<HTMLElement>('h1')?.focus();
  }, [copied]);
  if (!ctx) return null;
  const query = new URLSearchParams(search);
  let mode: LabelEntryMode | null;
  if (editId !== undefined) {
    const id = uuidParam(editId);
    mode = id ? { kind: 'edit', entryId: id } : null;
  } else if (__FEATURE_F_032__ && query.has('copiaza')) {
    const id = uuidParam(query.get('copiaza'));
    mode = id ? { kind: 'copy', sourceId: id, date: dateParam(query.get('data')) } : null;
  } else if (__FEATURE_F_033__ && query.has('inlocuieste')) {
    const id = uuidParam(query.get('inlocuieste'));
    mode = id ? { kind: 'replace', sourceId: id, date: dateParam(query.get('data')) } : null;
  } else mode = { kind: 'new', date: dateParam(query.get('data')) };
  if (!mode) return <NotFound />;
  return (
    <LabelEntryScreen
      // A recent entry picked on the add screen opens its copy form as a new screen.
      key={mode.kind === 'copy' ? mode.sourceId : mode.kind}
      {...ctx}
      SearchTab={SearchTab}
      RecentTab={RecentTab}
      FavoriteTab={FavoriteTab}
      OwnTab={OwnTab}
      mode={mode}
      tab={new URLSearchParams(search).get(TAB_PARAM)}
      onTab={(tab) => {
        const next = new URLSearchParams(search);
        if (tab === 'recent') next.delete(TAB_PARAM);
        else next.set(TAB_PARAM, tab);
        const text = next.toString();
        navigate(text ? `${path}?${text}` : path, { replace: true, view: true });
      }}
      NutrientsSlot={__FEATURE_F_094__ ? NutrientFields : undefined}
      DetailsSlot={DetailsSlot}
      mealSlotId={
        __FEATURE_F_038__ && (mode.kind === 'new' || mode.kind === 'copy') ? uuidParam(query.get('masa')) : null
      }
    />
  );
}

/**
 * RT-74 SCR-116 and RT-75 SCR-071 (Tasks 251, 254): pick a product, then check and save it in the label form. The day
 * and the meal (F-038) come from `?data=` and `?masa=` and go into the form. The picked product stays in memory only.
 */
function CatalogRoute({ scan }: { scan: boolean }): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  useEffect(() => {
    if (product) document.querySelector<HTMLElement>('h1')?.focus();
  }, [product]);
  if (!ctx) return null;
  const query = new URLSearchParams(search);
  const date = dateParam(query.get('data')) ?? ctx.today;
  const meal = __FEATURE_F_038__ ? uuidParam(query.get('masa')) : null;
  if (product) {
    return (
      <LabelEntryScreen
        {...ctx}
        mode={{ kind: 'new', date }}
        NutrientsSlot={__FEATURE_F_094__ ? NutrientFields : undefined}
        DetailsSlot={DetailsSlot}
        mealSlotId={meal}
        product={product}
        {...(__FEATURE_F_015__ && scan ? { onSearchName: (draft) => ctx.nav.go(ctx.nav.search(draft)) } : {})}
      />
    );
  }
  const params = { date, ...(meal ? { meal } : {}) };
  // "Scrie eticheta" after a search or a scan opens the add screen on its Manual tab.
  const add = ctx.nav.add(params);
  const labelPath = `${add}${add.includes('?') ? '&' : '?'}${TAB_PARAM}=manual`;
  if (__FEATURE_F_015__ && scan) {
    return (
      <BarcodeScanScreen
        {...ctx}
        reads={catalogReads}
        date={date}
        searchPath={ctx.nav.search(params)}
        labelPath={labelPath}
        onPick={setProduct}
        {...(__FEATURE_F_028__ ? { personalFoods: foodPersonalFoods } : {})}
      />
    );
  }
  return (
    <CatalogSearchScreen
      {...ctx}
      reads={catalogReads}
      date={date}
      labelPath={labelPath}
      scanPath={__FEATURE_F_015__ ? ctx.nav.scan(params) : null}
      comparePath={__FEATURE_F_101__ && __FEATURE_F_017__ ? FOOD_PATHS.compare : null}
      marks={favouritesOf(ctx)}
      onPick={setProduct}
    />
  );
}

/** RT-76 SCR-074 (Task 261): two foods side by side; nothing is saved. */
function CompareRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <CompareScreen {...ctx} reads={catalogReads} {...(__FEATURE_F_099__ ? { personalFoods: foodPersonalFoods } : {})} />
  );
}

function GoalsRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <WithBack parent={ctx.nav.day(ctx.today)}>
      <GoalsScreen
        {...ctx}
        GoalSlot={__FEATURE_F_093__ ? GoalSection : undefined}
        TargetsSlot={__FEATURE_F_095__ ? TargetsSection : undefined}
        BudgetSlot={BudgetSlot}
        MealTargetsSlot={MealTargetsSlot}
      />
    </WithBack>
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
  return (
    <WithBack parent={ctx.nav.day(ctx.today)}>
      <NutritionReportScreen today={ctx.today} load={loadReport} />
    </WithBack>
  );
}

/** RT-42 SCR-066 (Task 149): the saved meals read and write through their adapter; the day opens on `?data=`. */
function MealsRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  if (!ctx) return null;
  const date = dateParam(new URLSearchParams(search).get('data')) ?? ctx.today;
  return (
    <WithBack parent={ctx.nav.day(date)}>
      <SavedMealScreen {...ctx} savedMeals={foodSavedMeals} date={date} />
    </WithBack>
  );
}

/** RT-43 SCR-067 (Task 154): the nutrient rows of the range from the owner-only view; the screen sends nothing. */
function AnalysisRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <WithBack parent={ctx.nav.day(ctx.today)}>
      <AnalysisScreen today={ctx.today} load={(from, to) => foodSeriesReads.getNutrientSeries(from, to)} />
    </WithBack>
  );
}

/** RT-77 SCR-098 (Task 133): the owner's day totals of the last 7, 30 or 90 days; the screen sends nothing. */
function TrendsRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { path, search, navigate } = useRouter();
  if (!ctx) return null;
  return (
    <WithBack parent={ctx.nav.day(ctx.today)}>
      <TrendsScreen
        today={ctx.today}
        reads={foodSeriesReads}
        range={new URLSearchParams(search).get(RANGE_PARAM)}
        onRange={(days) => navigate(`${path}?${RANGE_PARAM}=${days}`, { replace: true, view: true })}
      />
    </WithBack>
  );
}

/** RT-44 SCR-068 (Task 197): the routine editor, opened on `?rutina=` from the card's "Editează". */
function RoutineRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  if (!ctx) return null;
  const itemId = uuidParam(new URLSearchParams(search).get('rutina'));
  return (
    <WithBack parent={ctx.nav.day(ctx.today)}>
      <RoutineScreen {...ctx} routineItems={foodRoutineItems} suggestions={foodSuggestions} itemId={itemId} />
    </WithBack>
  );
}

/**
 * RT-49 SCR-072 (Task 141; audit S31): the client's own foods, the recipes tab (`?tab=retete`) and the recipe builder
 * (`?reteta=noua` or an id). Foods read and write through their adapter; the serving controls follow F-030 (Task 194).
 */
function PersonalFoodsRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  const params = new URLSearchParams(search);
  const foodsHref = FOOD_PATHS.personalFoods;
  const recipesPath = `${foodsHref}?tab=retete`;
  const editing = params.get('reteta');
  // Editing is opened from the recipe's screen where that is in the build; a new recipe from the recipes tab.
  const editedId = uuidParam(editing);
  const builderParent =
    __FEATURE_F_115__ && __FEATURE_F_017__ && editedId ? `${FOOD_PATHS.recipe}/${editedId}` : recipesPath;
  const leaveBuilder = useBack(builderParent);
  if (!ctx) return null;
  if (editing !== null) {
    const recipeId = editing === 'noua' ? null : uuidParam(editing);
    if (editing !== 'noua' && !recipeId) return <NotFound />;
    return (
      <WithBack parent={builderParent}>
        <RecipeBuilderScreen
          key={editing}
          {...ctx}
          recipes={foodRecipes}
          personalFoods={foodPersonalFoods}
          recipeId={recipeId}
          onSaved={leaveBuilder}
          missing={<NotFound />}
        />
      </WithBack>
    );
  }
  const current = params.get('tab') === 'retete' ? 'recipes' : 'foods';
  const tabs = <RecipeTabs current={current} foodsHref={href(foodsHref)} recipesHref={href(recipesPath)} />;
  return (
    <WithBack parent={ctx.nav.day(ctx.today)}>
      {current === 'recipes' ? (
        <RecipeListScreen
          recipes={foodRecipes}
          accountId={ctx.accountId}
          tabs={tabs}
          recipeHref={(id) =>
            href(__FEATURE_F_115__ && __FEATURE_F_017__ ? `${FOOD_PATHS.recipe}/${id}` : `${foodsHref}?reteta=${id}`)
          }
          newHref={href(`${foodsHref}?reteta=noua`)}
          {...(__FEATURE_F_128__
            ? {
                libraryLink: (
                  <a className="link link--standalone" href={href(FOOD_PATHS.library)}>
                    {tRecipe('food.library.link')}
                  </a>
                ),
              }
            : {})}
        />
      ) : (
        <PersonalFoodsScreen
          {...ctx}
          personalFoods={foodPersonalFoods}
          {...(__FEATURE_F_030__ ? { servings: foodServings } : {})}
          tabs={tabs}
          {...(__FEATURE_F_044__ && __FEATURE_F_020__ && __FEATURE_F_099__
            ? { receivedHref: href(TEMPLATES_PATH) }
            : {})}
        />
      )}
    </WithBack>
  );
}

const TIME_PARAM = 'timp';
const COST_PARAM = 'cost';

/** RT-95 SCR-101 (Task 283): the recipe library; `?q=` and the filters are the search, `?reteta=` the opened recipe. */
function LibraryRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search, navigate } = useRouter();
  const params = new URLSearchParams(search);
  const query = params.get('q') ?? '';
  const recipeId = uuidParam(params.get('reteta'));
  const time = params.get(TIME_PARAM);
  const cost = params.get(COST_PARAM);
  // An unknown value in the address is no filter.
  const choice: TimeCostChoice = __FEATURE_F_116__
    ? {
        time: time === '15' || time === '30' ? time : 'any',
        cost: cost === 'cheap' || cost === 'medium' || cost === 'expensive' ? cost : 'any',
      }
    : NO_TIME_COST;
  const listPath = (q: string, next: TimeCostChoice): string => {
    const out = new URLSearchParams();
    if (q !== '') out.set('q', q);
    if (next.time !== 'any') out.set(TIME_PARAM, next.time);
    if (next.cost !== 'any') out.set(COST_PARAM, next.cost);
    const text = out.toString();
    return text === '' ? FOOD_PATHS.library : `${FOOD_PATHS.library}?${text}`;
  };
  const list = listPath(query, choice);
  const back = useBack(recipeId ? list : `${FOOD_PATHS.personalFoods}?tab=retete`);
  if (!ctx) return null;
  return (
    <RecipeLibraryScreen
      key={recipeId ?? 'list'}
      library={foodLibrary}
      accountId={ctx.accountId}
      zone={ctx.zone}
      online={ctx.online}
      onBack={back}
      recipeId={recipeId}
      query={query}
      choice={choice}
      onSearch={(q, next) => navigate(listPath(q, next), { replace: true, view: true })}
      recipeHref={(id) => href(`${list}${list.includes('?') ? '&' : '?'}reteta=${id}`)}
      onCopied={(id) =>
        ctx.nav.go(
          __FEATURE_F_115__ && __FEATURE_F_017__
            ? `${FOOD_PATHS.recipe}/${id}`
            : `${FOOD_PATHS.personalFoods}?tab=retete`,
        )
      }
      {...(__FEATURE_F_116__ ? { Filters: TimeCostFilters, limits: timeCostLimits(choice) } : {})}
    />
  );
}

/** Where to get a first recipe, for the plan generator. */
function FirstRecipeLinks(): ReactElement {
  return (
    <div className="list">
      <ListRow to={href(`${FOOD_PATHS.personalFoods}?reteta=noua`)} title={tRecipe('food.recipe.new')} />
      {__FEATURE_F_128__ ? <ListRow to={href(FOOD_PATHS.library)} title={tRecipe('food.library.link')} /> : null}
    </div>
  );
}

/** RT-79 SCR-082 (Task 172): the current week's plan over the plan, food, recipe and meal slot adapters. */
function PlanRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  const recipeLinks = __FEATURE_F_099__ ? <FirstRecipeLinks /> : null;
  return (
    <PlanScreen
      {...ctx}
      plans={foodPlans}
      personalFoods={foodPersonalFoods}
      recipes={foodRecipes}
      mealSlots={foodMealSlots}
      {...(__FEATURE_F_116__ ? { Filters: TimeCostFilters } : {})}
      {...(__FEATURE_F_112__ || __FEATURE_F_129__
        ? {
            generator: {
              variant: __FEATURE_F_112__ ? ('slots' as const) : ('goal' as const),
              recipes: foodRecipes,
              recipeLinks,
            },
          }
        : {})}
      {...(__FEATURE_F_113__ ? { reviewPath: FOOD_PATHS.planReview } : {})}
      {...(__FEATURE_F_144__ ? { templatesPath: FOOD_PATHS.planTemplates } : {})}
      {...(__FEATURE_F_110__ || __FEATURE_F_112__ || __FEATURE_F_129__
        ? {
            builderLinks: (
              <>
                {__FEATURE_F_129__ ? (
                  <a className="link link--standalone" href={href(FOOD_PATHS.planNew)}>
                    {tPlan('food.plan.generate.title')}
                  </a>
                ) : null}
                {__FEATURE_F_112__ ? (
                  <a className="link link--standalone" href={href(FOOD_PATHS.planSlots)}>
                    {tPlan('food.plan.slots.title')}
                  </a>
                ) : null}
                {__FEATURE_F_110__ ? (
                  <a className="link link--standalone" href={href(FOOD_PATHS.planTraining)}>
                    {tPlan('food.plan.training.title')}
                  </a>
                ) : null}
              </>
            ),
          }
        : {})}
      {...(__FEATURE_F_118__ || (__FEATURE_F_114__ && __FEATURE_F_115__ && __FEATURE_F_017__)
        ? {
            groceryLink: (
              <>
                {__FEATURE_F_118__ ? (
                  <a className="link link--standalone" href={href(FOOD_PATHS.grocery)}>
                    {tGrocery('food.grocery.title')}
                  </a>
                ) : null}
                {__FEATURE_F_114__ && __FEATURE_F_115__ && __FEATURE_F_017__ ? (
                  <a className="link link--standalone" href={href(FOOD_PATHS.prep)}>
                    {tPrep('food.prep.title')}
                  </a>
                ) : null}
              </>
            ),
          }
        : {})}
    />
  );
}

/** RT-82 SCR-091 (Tasks 167, 173): the grocery list; the plan source only with F-109. */
function GroceryRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <GroceryScreen
      {...ctx}
      grocery={foodGrocery}
      recipes={foodRecipes}
      {...(__FEATURE_F_109__ ? { plans: foodPlans } : {})}
    />
  );
}

/** RT-80 SCR-086 (Task 175): swap and lock the meals of a week, one day at a time. */
function PlanReviewRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <PlanReviewScreen
      {...ctx}
      plans={foodPlans}
      personalFoods={foodPersonalFoods}
      recipes={foodRecipes}
      mealSlots={foodMealSlots}
      planPath={FOOD_PATHS.plan}
      {...(__FEATURE_F_129__ ? { diary: foodPlanDiary } : {})}
    />
  );
}

/** RT-135 (Task 452): a week's draft from a plan template. */
function PlanTemplatesRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <PlanTemplatesScreen
      {...ctx}
      plans={foodPlans}
      personalFoods={foodPersonalFoods}
      recipes={foodRecipes}
      mealSlots={foodMealSlots}
      templates={foodPlanTemplates}
      planPath={FOOD_PATHS.plan}
    />
  );
}

/** Stable, so the builder reads the training week once per week shown. */
const trainingWeek: PlanBuilderScreenProps['readTrainingWeek'] =
  __FEATURE_F_110__ && __FEATURE_F_018__ && __FEATURE_F_108__
    ? (weekStart) => readTrainingWeek(backendScheduleServer, weekStart)
    : undefined;

/** RT-87, RT-88 SCR-085 and RT-89 SCR-083 (Tasks 322, 320, 318): the generator screen with its three entries. */
function PlanBuilderRoute({ variant }: { variant: PlanBuilderScreenProps['variant'] }): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <PlanBuilderScreen
      // Each entry starts with its own form.
      key={variant}
      {...ctx}
      variant={variant}
      grid={__FEATURE_F_112__}
      plans={foodPlans}
      personalFoods={foodPersonalFoods}
      recipes={foodRecipes}
      mealSlots={foodMealSlots}
      planPath={FOOD_PATHS.plan}
      {...(variant === 'training' && trainingWeek ? { readTrainingWeek: trainingWeek } : {})}
      {...(__FEATURE_F_099__ ? { recipeLinks: <FirstRecipeLinks /> } : {})}
    />
  );
}

/** RT-81 SCR-088 (Task 181): one recipe with its per-portion values; one portion is logged as an entry. */
function RecipeRoute({ id }: { id: string }): ReactElement | null {
  const ctx = useFoodContext();
  const recipeId = uuidParam(id);
  if (!recipeId) return <NotFound />;
  if (!ctx) return null;
  return (
    <RecipeScreen
      key={recipeId}
      {...ctx}
      recipes={foodRecipes}
      recipeId={recipeId}
      missing={<NotFound />}
      {...(__FEATURE_F_114__
        ? {
            steps: (recipe: { id: Uuid; revision: number }) => (
              <RecipeStepsEditor
                {...ctx}
                prep={foodPrep}
                recipeId={recipe.id}
                revision={recipe.revision}
                readRevision={async () => {
                  const read = await foodRecipes.listRecipes({ accountId: ctx.accountId });
                  return (read.ok && read.value.find((r) => r.id === recipe.id)?.revision) || null;
                }}
              />
            ),
          }
        : {})}
      {...(__FEATURE_F_127__ ? { kitchenHref: href(`${FOOD_PATHS.recipe}/${recipeId}/gatit`) } : {})}
      {...(__FEATURE_F_099__ ? { editHref: href(`${FOOD_PATHS.personalFoods}?reteta=${recipeId}`) } : {})}
      {...(__FEATURE_F_119__
        ? {
            sourceLinks: (url: string | null) => (
              <RecipeSourceLinks url={url} linkHref={href(`${FOOD_PATHS.recipe}/${recipeId}/link`)} />
            ),
          }
        : {})}
    />
  );
}

/** RT-85 SCR-087 (Task 179): one checklist for the recipes of this week's plan. */
function PrepRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <WithBack parent={FOOD_PATHS.plan}>
      <PrepSessionScreen
        {...ctx}
        plans={foodPlans}
        prep={foodPrep}
        planHref={href(FOOD_PATHS.plan)}
        recipeHref={(recipeId) => href(`${FOOD_PATHS.recipe}/${recipeId}`)}
      />
    </WithBack>
  );
}

/** RT-86 SCR-100 (Task 183): one recipe step at a time. */
function KitchenRoute({ id }: { id: string }): ReactElement | null {
  const ctx = useFoodContext();
  const recipeId = uuidParam(id);
  if (!recipeId) return <NotFound />;
  if (!ctx) return null;
  return (
    <KitchenModeScreen
      key={recipeId}
      accountId={ctx.accountId}
      recipes={foodRecipes}
      prep={foodPrep}
      recipeId={recipeId}
      missing={<NotFound />}
      onExit={() => ctx.nav.back(`${FOOD_PATHS.recipe}/${recipeId}`)}
    />
  );
}

/** RT-83 SCR-092 (Task 280): the source link of one recipe. */
function RecipeLinkRoute({ id }: { id: string }): ReactElement | null {
  const ctx = useFoodContext();
  const recipeId = uuidParam(id);
  if (!recipeId) return <NotFound />;
  if (!ctx) return null;
  const parent = `${FOOD_PATHS.recipe}/${recipeId}`;
  return (
    <WithBack parent={parent}>
      <RecipeLinkScreen
        key={recipeId}
        recipes={foodRecipes}
        accountId={ctx.accountId}
        recipeId={recipeId}
        online={ctx.online}
        missing={<NotFound />}
      />
    </WithBack>
  );
}

/** RT-129 SCR-132 (Task 1033): the templates the client received. */
function ReceivedTemplatesRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <WithBack parent={FOOD_PATHS.food}>
      <ReceivedTemplatesScreen
        templates={foodTemplates}
        accountId={ctx.accountId}
        zone={ctx.zone}
        foodsHref={ctx.nav.href(FOOD_PATHS.personalFoods)}
      />
    </WithBack>
  );
}

/** RT-130 SCR-132 (Task 1033): the trainer's templates and who they were sent to. */
function TrainerTemplatesRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const [clients, reload] = useClients();
  if (!ctx) return null;
  return (
    <WithBack parent="/conexiuni">
      {clients.status === 'loading' ? <LoadingState rows={3} /> : null}
      {clients.status === 'error' ? <ReadError text={readFailureText(clients.error)} onRetry={reload} /> : null}
      {clients.status === 'ready' ? (
        <TrainerTemplatesScreen templates={foodTemplates} accountId={ctx.accountId} clients={clients.value} />
      ) : null}
    </WithBack>
  );
}

/** RT-50 SCR-090 (Task 315): the ideas of the day opened on `?data=`; the screen sends nothing. */
function IdeasRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  if (!ctx) return null;
  const date = dateParam(new URLSearchParams(search).get('data')) ?? ctx.today;
  return (
    <WithBack parent={ctx.nav.day(date)}>
      <MealIdeasScreen
        {...ctx}
        mealIdeas={mealIdeasReads}
        date={date}
        {...(__FEATURE_F_128__ && __FEATURE_F_099__
          ? { recipeHref: (id: Uuid) => href(`${FOOD_PATHS.library}?reteta=${id}`) }
          : {})}
      />
    </WithBack>
  );
}

/** The share link part of SCR-114 (F-026, Task 1025): discovery's panel, composed here (EN-3). */
const ShareLinkSlot: ComponentType<{ excluded: ReadonlyArray<string> }> | undefined = __FEATURE_F_026__
  ? ({ excluded }) => (
      <ShareLinkPanel
        data={shareLinkData}
        excluded={excluded}
        linkOf={(token) => `${window.location.origin}${href(DISCOVERY_PATHS.share.replace(':token', token))}`}
      />
    )
  : undefined;

/** RT-73 SCR-114 (Task 473): the picture of the day opened on `?data=`; only the chosen field names are saved. */
function StoryRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { path, search, navigate } = useRouter();
  if (!ctx) return null;
  const date = dateParam(new URLSearchParams(search).get('data')) ?? ctx.today;
  return (
    <WithBack parent={ctx.nav.day(date)}>
      <StoryScreen
        key={date}
        onDate={(day) => navigate(`${path}?data=${day}`, { replace: true })}
        {...ctx}
        storySettings={foodStorySettings}
        mealSlots={foodMealSlots}
        date={date}
        {...(ShareLinkSlot ? { LinkSlot: ShareLinkSlot } : {})}
      />
    </WithBack>
  );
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
      FavouriteSlot={FavouriteSlot}
      RatingSlot={RatingSlot}
      ServingsSlot={EntryServingsSlot}
    />
  );
}

function foodScreen(routeId: string, params: Record<string, string>): ReactElement | null {
  // With every food feature off the whole body, and with it FOOD_PATHS, folds away (T-201).
  if (!(
    __FEATURE_F_014__ ||
    __FEATURE_F_017__ ||
    __FEATURE_F_032__ ||
    __FEATURE_F_033__ ||
    __FEATURE_F_099__ ||
    __FEATURE_F_109__ ||
    __FEATURE_F_118__
  ))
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
    case 'RT-74':
      return __FEATURE_F_005__ && __FEATURE_F_014__ ? (
        <RouteGuard auth="signedIn" features={['F-005', 'F-014']}>
          <CatalogRoute key="search" scan={false} />
        </RouteGuard>
      ) : null;
    case 'RT-76':
      return __FEATURE_F_101__ && __FEATURE_F_005__ && __FEATURE_F_017__ ? (
        <RouteGuard auth="signedIn" features={['F-101', 'F-005', 'F-017']}>
          <CompareRoute />
        </RouteGuard>
      ) : null;
    case 'RT-75':
      return __FEATURE_F_015__ && __FEATURE_F_005__ && __FEATURE_F_014__ ? (
        <RouteGuard auth="signedIn" features={['F-005', 'F-014', 'F-015']}>
          <CatalogRoute key="scan" scan />
        </RouteGuard>
      ) : null;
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
    case 'RT-77':
      return __FEATURE_F_125__ && __FEATURE_F_017__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-125']}>
          <TrendsRoute />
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
    case 'RT-129':
    case 'RT-130':
      return __FEATURE_F_044__ && __FEATURE_F_020__ && __FEATURE_F_099__ ? (
        <RouteGuard auth="signedIn" features={['F-044', 'F-020', 'F-099']}>
          {routeId === 'RT-129' ? <ReceivedTemplatesRoute /> : <TrainerTemplatesRoute />}
        </RouteGuard>
      ) : null;
    case 'RT-95':
      return __FEATURE_F_128__ && __FEATURE_F_099__ ? (
        <RouteGuard auth="signedIn" features={['F-128', 'F-099']}>
          <LibraryRoute />
        </RouteGuard>
      ) : null;
    case 'RT-82':
      return __FEATURE_F_118__ ? (
        <RouteGuard auth="signedIn" features={['F-118']}>
          <GroceryRoute />
        </RouteGuard>
      ) : null;
    case 'RT-79':
      return __FEATURE_F_109__ ? (
        <RouteGuard auth="signedIn" features={['F-109']}>
          <PlanRoute />
        </RouteGuard>
      ) : null;
    case 'RT-87':
      return __FEATURE_F_109__ && __FEATURE_F_129__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-109', 'F-129']}>
          <PlanBuilderRoute variant="goal" />
        </RouteGuard>
      ) : null;
    case 'RT-88':
      return __FEATURE_F_109__ && __FEATURE_F_112__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-109', 'F-112']}>
          <PlanBuilderRoute variant="slots" />
        </RouteGuard>
      ) : null;
    case 'RT-89':
      return __FEATURE_F_109__ && __FEATURE_F_110__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-109', 'F-110']}>
          <PlanBuilderRoute variant="training" />
        </RouteGuard>
      ) : null;
    case 'RT-80':
      return __FEATURE_F_109__ && __FEATURE_F_113__ ? (
        <RouteGuard auth="signedIn" features={['F-109', 'F-113']}>
          <PlanReviewRoute />
        </RouteGuard>
      ) : null;
    case 'RT-135':
      return __FEATURE_F_109__ && __FEATURE_F_144__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-109', 'F-144']}>
          <PlanTemplatesRoute />
        </RouteGuard>
      ) : null;
    case 'RT-81':
      return __FEATURE_F_115__ && __FEATURE_F_017__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-115']}>
          <RecipeRoute id={params.id ?? ''} />
        </RouteGuard>
      ) : null;
    case 'RT-83':
      return __FEATURE_F_119__ && __FEATURE_F_115__ && __FEATURE_F_017__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-115', 'F-119']}>
          <RecipeLinkRoute id={params.id ?? ''} />
        </RouteGuard>
      ) : null;
    case 'RT-85':
      return __FEATURE_F_114__ && __FEATURE_F_109__ && __FEATURE_F_115__ && __FEATURE_F_017__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-109', 'F-114', 'F-115']}>
          <PrepRoute />
        </RouteGuard>
      ) : null;
    case 'RT-86':
      return __FEATURE_F_127__ && __FEATURE_F_115__ && __FEATURE_F_017__ ? (
        <RouteGuard auth="signedIn" features={['F-017', 'F-115', 'F-127']}>
          <KitchenRoute id={params.id ?? ''} />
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
