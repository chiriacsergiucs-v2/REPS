// The strength screens mounted by route id (FLOW 12). Each case wraps its screen in a RouteGuard with its features; kept
// apart so domain work does not collide in App.tsx. Returns null for a route id this domain does not own. Each case is
// inside its feature constant's branch, so a build without the feature carries no strength path (T-201).
import { useEffect, useMemo, type ReactElement } from 'react';
import {
  ActiveWorkoutScreen,
  CalendarScreen,
  SessionScreen,
  WorkoutsScreen,
  type StrengthContext,
} from '../domains/strength/index.ts';
import { parseUuid } from '../shared/ids.ts';
import { civilDateAt, isIanaZone, parseCivilMonth, type CivilMonth, type IanaZone } from '../shared/time.ts';
import { NotFound } from './NotFound.tsx';
import { SessionCoachingSlot } from './screens-coaching.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { href, useRouter } from './router.tsx';
import { useOnlineStatus, useServices } from './services.tsx';

/** The device's zone (D-334); tests fix it through `AppData.zone`. */
export function deviceZone(): IanaZone {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return isIanaZone(zone) ? zone : ('UTC' as IanaZone);
}

const BASE = __FEATURE_F_018__ ? '/antrenamente' : '';

/** The context every strength screen and the journal's workout card (SCR-010) get; null while signed out. */
export function useStrengthContext(): StrengthContext | null {
  const { account, now, data } = useServices();
  const { navigate } = useRouter();
  const online = useOnlineStatus();
  return useMemo(() => {
    if (!account) return null;
    return {
      data: data.strength,
      accountId: account.id,
      now,
      zone: data.zone ?? deviceZone(),
      online,
      nav: {
        workouts: BASE,
        active: `${BASE}/activ`,
        session: (id) => `${BASE}/sesiune/${id}`,
        calendar: __FEATURE_F_045__ ? (month?: CivilMonth) => `${BASE}/calendar${month ? `/${month}` : ''}` : null,
        exportPath: __FEATURE_F_060__ ? '/cont/export' : null,
        importPath: __FEATURE_F_023__ ? '/cont/import' : null,
        href,
        go: navigate,
      },
      features: {
        plates: __FEATURE_F_051__,
        restTimer: __FEATURE_F_048__,
        reminder: __FEATURE_F_056__,
        rename: __FEATURE_F_007__,
      },
    };
  }, [account, now, data, online, navigate]);
}

function Screen({ render }: { render: (ctx: StrengthContext) => ReactElement }): ReactElement | null {
  const ctx = useStrengthContext();
  return ctx ? render(ctx) : null;
}

function CurrentMonth(): null {
  const { now, data } = useServices();
  const { navigate } = useRouter();
  useEffect(() => {
    const month = civilDateAt(now(), data.zone ?? deviceZone()).slice(0, 7);
    navigate(`${BASE}/calendar/${month}`, { replace: true });
  }, [now, data, navigate]);
  return null;
}

export function strengthScreen(routeId: string, params: Record<string, string>): ReactElement | null {
  if (__FEATURE_F_018__) {
    switch (routeId) {
      case 'RT-12':
        return (
          <RouteGuard auth="signedIn" features={['F-018']}>
            <Screen render={(ctx) => <WorkoutsScreen ctx={ctx} />} />
          </RouteGuard>
        );
      case 'RT-13':
        return (
          <RouteGuard auth="signedIn" features={['F-018']}>
            <Screen render={(ctx) => <ActiveWorkoutScreen ctx={ctx} />} />
          </RouteGuard>
        );
      case 'RT-14': {
        const id = parseUuid(params.id ?? '');
        if (!id.ok) return <NotFound />;
        return (
          <RouteGuard auth="signedIn" features={['F-018']}>
            <Screen
              render={(ctx) => (
                <SessionScreen
                  ctx={ctx}
                  sessionId={id.value}
                  // The coaching slot (WP-055, WP-057; RV2-016): notes and comments when F-022 or F-069 is on.
                  coaching={
                    __FEATURE_F_022__ || __FEATURE_F_069__ ? <SessionCoachingSlot sessionId={id.value} /> : null
                  }
                />
              )}
            />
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
            <Screen render={(ctx) => <CalendarScreen ctx={ctx} month={month.value} />} />
          </RouteGuard>
        );
      }
    }
  }
  return null;
}
