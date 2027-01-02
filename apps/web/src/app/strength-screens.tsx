// The strength screens mounted by route id (FLOW 12). Each case wraps its screen in a RouteGuard with its features; kept
// apart so domain work does not collide in App.tsx. Returns null for a route id this domain does not own. Each case is
// inside its feature constant's branch, so a build without the feature carries no strength path (T-201).
// Loaded on demand through screens-strength.tsx as its own route chunk (G-092); the context hook lives in
// context-strength.ts so the journal (RT-05, in the start chunk) does not pull these screens in.
import { use, useEffect, type ComponentType, type ReactElement } from 'react';
import {
  ActiveWorkoutScreen,
  ActivityScreen,
  loadActivityServer,
  CalendarScreen,
  CatalogAbout,
  ExerciseHistoryScreen,
  exerciseProgress,
  exerciseRecords,
  backendEquipmentTags,
  finishStatusParts,
  monthOf,
  catalogParts,
  placeParts,
  PlacesScreen,
  previousSetParts,
  ProgressGraph,
  ReassignScreen,
  RecordsSection,
  RoutinesScreen,
  RoutineEditorScreen,
  routineKeepParts,
  backendRoutineServer,
  ScheduleScreen,
  backendScheduleServer,
  SessionScreen,
  supersetParts,
  warmupParts,
  effortParts,
  WorkoutsScreen,
  type StrengthContext,
} from '../domains/strength/index.ts';
import { t } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import { tRoutines } from '@reps/i18n/routines';
import { parseUuid, type Uuid } from '@reps/shared/ids';
import { civilDateAt, parseCivilMonth, deviceZone } from '@reps/shared/time';
import { STRENGTH_BASE as BASE, useStrengthContext } from './context-strength.ts';
import { WithBack } from './BackButton.tsx';
import { forgetOnRetry } from './lazy-route.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { useRouter } from './router.tsx';
import { useServices } from './services.tsx';

const ROUTINES = `${BASE}/rutine`;
const routineEditPath = (id: Uuid | null): string => `${ROUTINES}/${id ?? 'noua'}`;

/** The place choice of the exercise picker bound to its server (F-052, Task 294); undefined while F-052 is off. */
const places = __FEATURE_F_052__ ? placeParts(backendEquipmentTags) : undefined;

/** The shared catalog of the exercise picker (Task 932); the equipment is saved only while F-052 is on. */
const Catalog = __FEATURE_F_007__ ? catalogParts(__FEATURE_F_052__ ? backendEquipmentTags : undefined) : undefined;

function Screen({ render }: { render: (ctx: StrengthContext) => ReactElement }): ReactElement | null {
  const ctx = useStrengthContext();
  return ctx ? render(ctx) : null;
}

/** SCR-062 (Task 88): the activity server comes from the app data; production uses the backend one. */
function ActivityRoute(): ReactElement | null {
  const { data } = useServices();
  const server = data.activity ?? use(loadActivityServer(forgetOnRetry));
  return <Screen render={(ctx) => <ActivityScreen ctx={ctx} server={server} />} />;
}

function CurrentMonth(): null {
  const { now, data } = useServices();
  const { navigate } = useRouter();
  useEffect(() => {
    const month = monthOf(civilDateAt(now(), data.zone ?? deviceZone()));
    navigate(`${BASE}/calendar/${month}`, { replace: true });
  }, [now, data, navigate]);
  return null;
}

/** What other domains show on the strength screens; screens-strength.tsx gives them. */
export interface StrengthSlots {
  /** SCR-020: the training widgets of the dashboard. */
  summary?: ReactElement | undefined;
  /** SCR-022: the trainer's notes and the client's comments. */
  Coaching?: ComponentType<{ sessionId: Uuid }> | undefined;
}

function strengthScreen(
  routeId: string,
  params: Record<string, string>,
  { summary, Coaching }: StrengthSlots,
): ReactElement | null {
  if (__FEATURE_F_018__) {
    switch (routeId) {
      case 'RT-12':
        return (
          <RouteGuard auth="signedIn" features={['F-018']}>
            <Screen
              render={(ctx) => (
                <WorkoutsScreen
                  ctx={ctx}
                  summary={summary}
                  finishStatus={__FEATURE_F_059__ ? finishStatusParts : undefined}
                  routines={{ to: ctx.nav.href(`${BASE}/rutine`), title: tRoutines('routines.title') }}
                  routineServer={backendRoutineServer}
                  places={
                    __FEATURE_F_052__
                      ? { to: ctx.nav.href(`${BASE}/locuri`), title: tPlaces('strength.location.title') }
                      : undefined
                  }
                  schedule={
                    __FEATURE_F_108__ ? { to: ctx.nav.href(`${BASE}/program`), title: t('schedule.title') } : undefined
                  }
                />
              )}
            />
          </RouteGuard>
        );
      case 'RT-13':
        return (
          <RouteGuard auth="signedIn" features={['F-018']}>
            <WithBack parent={BASE}>
              <Screen
                render={(ctx) => (
                  <ActiveWorkoutScreen
                    ctx={ctx}
                    // F-046 and F-049 (Tasks 237, 240): the grouping and warm-up controls only in a build that enables them (T-201).
                    superset={__FEATURE_F_046__ ? supersetParts : undefined}
                    warmup={__FEATURE_F_049__ ? warmupParts : undefined}
                    // F-050 (Task 243): the effort control; not selected, so absent from the build.
                    effort={__FEATURE_F_050__ ? effortParts : undefined}
                    // F-059 (Task 247): the confirmation state of a finish; not selected, so absent from the build.
                    finishStatus={__FEATURE_F_059__ ? finishStatusParts : undefined}
                    // F-057 (Task 201): the labelled previous set; not selected, so absent from the build.
                    previousSet={__FEATURE_F_057__ ? previousSetParts : undefined}
                    // F-058 (Task 340): which changes of the workout to keep in its routine.
                    routineKeep={__FEATURE_F_058__ ? routineKeepParts : undefined}
                    places={places}
                    Catalog={Catalog}
                  />
                )}
              />
            </WithBack>
          </RouteGuard>
        );
      case 'RT-38':
        return (
          <RouteGuard auth="signedIn" features={['F-018']}>
            <WithBack parent={BASE}>
              <ActivityRoute />
            </WithBack>
          </RouteGuard>
        );
      case 'RT-131':
        return (
          <RouteGuard auth="signedIn" features={['F-018']}>
            <WithBack parent={BASE}>
              <Screen
                render={(ctx) => <RoutinesScreen ctx={ctx} server={backendRoutineServer} editPath={routineEditPath} />}
              />
            </WithBack>
          </RouteGuard>
        );
      case 'RT-132':
      case 'RT-133': {
        const id = routeId === 'RT-132' ? null : parseUuid(params.id ?? '');
        if (id && !id.ok) return <NotFound />;
        return (
          <RouteGuard auth="signedIn" features={['F-018']}>
            <WithBack parent={ROUTINES}>
              <Screen
                render={(ctx) => (
                  <RoutineEditorScreen
                    key={id?.value ?? 'new'}
                    ctx={ctx}
                    server={backendRoutineServer}
                    routineId={id?.value ?? null}
                    routinesPath={ROUTINES}
                    places={places}
                    Catalog={Catalog}
                  />
                )}
              />
            </WithBack>
          </RouteGuard>
        );
      }
      case 'RT-14': {
        const id = parseUuid(params.id ?? '');
        if (!id.ok) return <NotFound />;
        return (
          <RouteGuard auth="signedIn" features={['F-018']}>
            <WithBack parent={BASE}>
              <Screen
                render={(ctx) => (
                  <SessionScreen
                    ctx={ctx}
                    sessionId={id.value}
                    superset={__FEATURE_F_046__ ? supersetParts : undefined}
                    warmup={__FEATURE_F_049__ ? warmupParts : undefined}
                    effort={__FEATURE_F_050__ ? effortParts : undefined}
                    // The coaching slot (WP-055, WP-057; RV2-016): notes and comments when F-022 or F-069 is on.
                    coaching={
                      (__FEATURE_F_022__ || __FEATURE_F_069__) && Coaching ? <Coaching sessionId={id.value} /> : null
                    }
                  />
                )}
              />
            </WithBack>
          </RouteGuard>
        );
      }
    }
  }
  if (__FEATURE_F_018__ && __FEATURE_F_045__) {
    switch (routeId) {
      case 'RT-15':
        return (
          <RouteGuard auth="signedIn" features={['F-018', 'F-045']}>
            <CurrentMonth />
          </RouteGuard>
        );
      case 'RT-16': {
        const month = parseCivilMonth(params.luna ?? '');
        if (!month.ok) return <NotFound />;
        return (
          <RouteGuard auth="signedIn" features={['F-018', 'F-045']}>
            <WithBack parent={BASE}>
              <Screen render={(ctx) => <CalendarScreen ctx={ctx} month={month.value} />} />
            </WithBack>
          </RouteGuard>
        );
      }
    }
  }
  if (__FEATURE_F_018__ && __FEATURE_F_055__ && routeId === 'RT-36') {
    const id = parseUuid(params.id ?? '');
    if (!id.ok) return <NotFound />;
    return (
      <RouteGuard auth="signedIn" features={['F-018', 'F-055']}>
        <WithBack parent={BASE}>
          <Screen
            render={(ctx) => (
              <ExerciseHistoryScreen
                ctx={ctx}
                exerciseId={id.value}
                effort={__FEATURE_F_050__ ? effortParts : undefined}
                About={__FEATURE_F_007__ ? CatalogAbout : undefined}
                // F-096 (WP-100): the records only in a build that enables them (T-201).
                records={__FEATURE_F_096__ ? { compute: exerciseRecords, Section: RecordsSection } : undefined}
                // F-097 (WP-101): the progress graph only in a build that enables it (T-201).
                progress={__FEATURE_F_097__ ? { compute: exerciseProgress, Graph: ProgressGraph } : undefined}
              />
            )}
          />
        </WithBack>
      </RouteGuard>
    );
  }
  if (__FEATURE_F_018__ && __FEATURE_F_054__ && routeId === 'RT-46') {
    const id = parseUuid(params.id ?? '');
    if (!id.ok) return <NotFound />;
    const historyPath = `${BASE}/exercitiu/${id.value}`;
    return (
      <RouteGuard auth="signedIn" features={['F-018', 'F-054']}>
        <WithBack parent={historyPath}>
          <Screen render={(ctx) => <ReassignScreen ctx={ctx} exerciseId={id.value} />} />
        </WithBack>
      </RouteGuard>
    );
  }
  if (__FEATURE_F_018__ && __FEATURE_F_052__ && routeId === 'RT-78') {
    return (
      <RouteGuard auth="signedIn" features={['F-018', 'F-052']}>
        <WithBack parent={BASE}>
          <Screen render={(ctx) => <PlacesScreen ctx={ctx} server={backendEquipmentTags} />} />
        </WithBack>
      </RouteGuard>
    );
  }
  if (__FEATURE_F_018__ && __FEATURE_F_108__ && routeId === 'RT-72') {
    return (
      <RouteGuard auth="signedIn" features={['F-018', 'F-108']}>
        <WithBack parent={BASE}>
          <Screen render={(ctx) => <ScheduleScreen ctx={ctx} server={backendScheduleServer} />} />
        </WithBack>
      </RouteGuard>
    );
  }
  return null;
}

/** The screen of a strength route id, SCR-003 otherwise. */
export function StrengthScreens({
  routeId,
  params,
  ...slots
}: { routeId: string; params: Record<string, string> } & StrengthSlots): ReactElement {
  return strengthScreen(routeId, params, slots) ?? <NotFound />;
}
