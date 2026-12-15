// The transfer screens mounted by route id (FLOW 12 wave B): the import wizard RT-26..RT-30 (F-023) and the workout
// export RT-31 (F-060). Each case wraps
// its screen in a RouteGuard with its feature; kept apart so domain work does not collide in App.tsx. Returns null for
// a route id this domain does not own. Each case is inside its feature constant's branch (T-201).
import { useMemo, type ReactElement } from 'react';
import {
  ColumnsScreen,
  ExercisesScreen,
  ExportScreen,
  FileScreen,
  WizardDraftKeeper,
  PreviewScreen,
  ResultScreen,
  type TransferContext,
} from '../domains/transfer/index.ts';
import { isIanaZone, type IanaZone } from '../shared/time.ts';
import { BackButton } from './BackButton.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { href, useRouter } from './router.tsx';
import { useOnlineStatus, useServices } from './services.tsx';

function deviceZone(): IanaZone {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return isIanaZone(zone) ? zone : ('UTC' as IanaZone);
}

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

function ExportRoute(): ReactElement | null {
  const { data } = useServices();
  return (
    <Screen
      render={(ctx) => (
        <>
          <BackButton parent={ctx.nav.account} />
          {data.saveFile ? <ExportScreen ctx={ctx} save={data.saveFile} /> : <ExportScreen ctx={ctx} />}
        </>
      )}
    />
  );
}

export function transferScreen(routeId: string): ReactElement | null {
  if (__FEATURE_F_023__) {
    const screens: Record<string, (ctx: TransferContext) => ReactElement | null> = {
      'RT-26': (ctx) => <FileScreen ctx={ctx} />,
      'RT-27': (ctx) => <ColumnsScreen ctx={ctx} />,
      'RT-28': (ctx) => <ExercisesScreen ctx={ctx} />,
      'RT-29': (ctx) => <PreviewScreen ctx={ctx} />,
      'RT-30': (ctx) => <ResultScreen ctx={ctx} />,
    };
    const render = screens[routeId];
    if (render) {
      return (
        <RouteGuard auth="signedIn" features={['F-023']}>
          <Screen
            render={(ctx) => (
              <>
                <WizardDraftKeeper ctx={ctx} />
                {render(ctx)}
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
        <ExportRoute />
      </RouteGuard>
    );
  }
  return null;
}

/** The lazily loaded transfer route (App.tsx, G-092): the screen of a transfer route id, SCR-003 otherwise. */
export function TransferRoute({ routeId }: { routeId: string }): ReactElement {
  return transferScreen(routeId) ?? <NotFound />;
}
