// The transfer screens mounted by route id (FLOW 12 wave B): the import wizard RT-26..RT-30 (F-023) and the workout
// export RT-31 (F-060). Each case wraps
// its screen in a RouteGuard with its feature; kept apart so domain work does not collide in App.tsx. Returns null for
// a route id this domain does not own. Each case is inside its feature constant's branch (T-201).
import { useMemo, type ReactElement } from 'react';
import {
  activityData,
  ActivityFileScreen,
  ActivitySourceScreen,
  ColumnsScreen,
  ExercisesScreen,
  ExportScreen,
  FileScreen,
  WizardDraftKeeper,
  PreviewScreen,
  ResultScreen,
  transferUndo,
  importHistory,
  type ActivityContext,
  type TransferContext,
} from '../domains/transfer/index.ts';
import { deviceZone } from '@reps/shared/time';
import { WithBack } from './BackButton.tsx';
import { PATHS } from './routes.ts';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { href, useRouter } from './router.tsx';
import { useOnlineStatus, useServices } from './services.tsx';

const BASE = __FEATURE_F_023__ ? '/cont/import' : '';

function useTransferContext(): TransferContext | null {
  const { account, now, data } = useServices();
  const { navigate } = useRouter();
  const online = useOnlineStatus();
  return useMemo(() => {
    if (!account) return null;
    return {
      data: data.transfer,
      accountId: account.id,
      online,
      zone: data.zone ?? deviceZone(),
      now,
      nav: {
        file: BASE,
        columns: `${BASE}/coloane`,
        exercises: `${BASE}/exercitii`,
        preview: `${BASE}/previzualizare`,
        result: `${BASE}/rezultat`,
        account: '/cont',
        workouts: __FEATURE_F_018__ ? '/antrenamente' : '/cont',
        href,
        go: navigate,
      },
    };
  }, [account, now, data, online, navigate]);
}

function Screen({ render }: { render: (ctx: TransferContext) => ReactElement | null }): ReactElement | null {
  const ctx = useTransferContext();
  return ctx ? render(ctx) : null;
}

/** F-126 (Tasks 276, 277): the activity screens, with their own context (the CSV wizard's is unchanged). */
function useActivityContext(): ActivityContext | null {
  const { account } = useServices();
  const { navigate } = useRouter();
  const online = useOnlineStatus();
  return useMemo(() => {
    if (!account) return null;
    return {
      data: activityData,
      // Its own chunk: the FIT library loads only when a file is chosen (start bundle budget, QG-18).
      decodeFit: async (bytes) => (await import('../platform/fit-file/index.ts')).decodeFitFile(bytes),
      accountId: account.id,
      online,
      nav: { importFile: '/cont/activitati/import', list: '/cont/activitati', account: '/cont', href, go: navigate },
    };
  }, [account, online, navigate]);
}

function ActivityRoute({ routeId }: { routeId: 'RT-47' | 'RT-48' }): ReactElement | null {
  const ctx = useActivityContext();
  if (!ctx) return null;
  // The import is reached from the imported list, so that is its parent (UI-D22).
  return (
    <WithBack parent={routeId === 'RT-47' ? '/cont/activitati' : PATHS.account}>
      {routeId === 'RT-47' ? <ActivityFileScreen ctx={ctx} /> : <ActivitySourceScreen ctx={ctx} />}
    </WithBack>
  );
}

function ExportRoute(): ReactElement | null {
  const { data } = useServices();
  return (
    <Screen
      render={(ctx) => (data.saveFile ? <ExportScreen ctx={ctx} save={data.saveFile} /> : <ExportScreen ctx={ctx} />)}
    />
  );
}

function transferScreen(routeId: string): ReactElement | null {
  if (__FEATURE_F_023__) {
    const screens: Record<string, (ctx: TransferContext) => ReactElement | null> = {
      'RT-26': (ctx) => <FileScreen ctx={ctx} history={importHistory} />,
      'RT-27': (ctx) => <ColumnsScreen ctx={ctx} />,
      'RT-28': (ctx) => <ExercisesScreen ctx={ctx} />,
      'RT-29': (ctx) => <PreviewScreen ctx={ctx} />,
      'RT-30': (ctx) => <ResultScreen ctx={ctx} undo={transferUndo} />,
    };
    const render = screens[routeId];
    if (render) {
      return (
        <RouteGuard auth="signedIn" features={['F-023']}>
          <Screen
            render={(ctx) => (
              <>
                <WizardDraftKeeper ctx={ctx} />
                {/* Steps 2 to 4 have the wizard's own "Înapoi" to the step before. */}
                {routeId === 'RT-26' || routeId === 'RT-30' ? (
                  <WithBack parent={PATHS.account}>{render(ctx)}</WithBack>
                ) : (
                  render(ctx)
                )}
              </>
            )}
          />
        </RouteGuard>
      );
    }
  }
  if (__FEATURE_F_060__ && routeId === 'RT-31') {
    return (
      <RouteGuard auth="signedIn" features={['F-060']}>
        <WithBack parent={PATHS.account}>
          <ExportRoute />
        </WithBack>
      </RouteGuard>
    );
  }
  if (__FEATURE_F_126__ && (routeId === 'RT-47' || routeId === 'RT-48')) {
    return (
      <RouteGuard auth="signedIn" features={['F-126']}>
        <ActivityRoute routeId={routeId} />
      </RouteGuard>
    );
  }
  return null;
}

/** The lazily loaded transfer route (App.tsx, G-092): the screen of a transfer route id, SCR-003 otherwise. */
export function TransferRoute({ routeId }: { routeId: string }): ReactElement {
  return transferScreen(routeId) ?? <NotFound />;
}
