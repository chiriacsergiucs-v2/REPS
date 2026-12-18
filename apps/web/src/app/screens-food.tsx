// The food screens mounted by route id (FLOW 12). Each case wraps its screen in a RouteGuard with its features; kept
// apart so domain work does not collide in App.tsx. Returns null for a route id this domain does not own. The screens
// are composed from the food public index (EN-3); their links are built here from the route constants (UI-D02), and
// the entry points of disabled features (copy F-032, energy only F-033) are not passed (ADR-015, RV3-025).
// This module is loaded on demand as its own route chunk (App.tsx, G-092); the context hook lives in context-food.ts so
// the journal (RT-05, in the start chunk) does not pull these screens in.
import { useEffect, type ComponentProps, type ReactElement } from 'react';
import {
  EnergyOnlyScreen,
  FastingSection,
  FoodDayScreen,
  FoodEntryScreen,
  GoalProgress,
  GoalSection,
  GoalsScreen,
  LabelEntryScreen,
  NutrientFields,
  NutrientTotals,
  NutritionReportScreen,
  foodSeriesReads,
  TargetProgress,
  TargetsSection,
  WaterSection,
  type LabelEntryMode,
  type ReportRows,
} from '../domains/food/index.ts';
import { parseUuid, type Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { useFoodContext } from './context-food.ts';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { useRouter } from './router.tsx';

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
  return <LabelEntryScreen {...ctx} mode={mode} NutrientsSlot={__FEATURE_F_094__ ? NutrientFields : undefined} />;
}

function GoalsRoute(): ReactElement | null {
  const ctx = useFoodContext();
  if (!ctx) return null;
  return (
    <GoalsScreen
      {...ctx}
      GoalSlot={__FEATURE_F_093__ ? GoalSection : undefined}
      TargetsSlot={__FEATURE_F_095__ ? TargetsSection : undefined}
    />
  );
}

function EnergyRoute(): ReactElement | null {
  const ctx = useFoodContext();
  const { search } = useRouter();
  if (!ctx) return null;
  return <EnergyOnlyScreen {...ctx} date={dateParam(new URLSearchParams(search).get('data'))} />;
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
    />
  );
}

export function foodScreen(routeId: string, params: Record<string, string>): ReactElement | null {
  // With every food feature off the whole body, and with it FOOD_PATHS, folds away (T-201).
  if (!(__FEATURE_F_014__ || __FEATURE_F_017__ || __FEATURE_F_032__ || __FEATURE_F_033__)) return null;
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
