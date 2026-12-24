// The settings screens mounted by route id (Task 110): SCR-111 RT-70 and SCR-112 RT-71. Loaded on demand as its own route
// chunk (App.tsx, G-092). Each case is inside its feature constant's branch (T-201) and wrapped in a RouteGuard.
import type { ReactElement } from 'react';
import { deviceZone } from '@reps/shared/time';
import { NotificationSettingsScreen, ReminderSettingsScreen } from '../domains/identity/index.ts';
import { WithBack } from './BackButton.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { PATHS } from './routes.ts';
import { SETTINGS_PATHS } from './routes-settings.ts';
import { href } from './router.tsx';
import { useServices } from './services.tsx';

function RemindersRoute(): ReactElement | null {
  const { account, data } = useServices();
  if (!account) return null;
  return <ReminderSettingsScreen identity={data.identity} accountId={account.id} deviceZone={deviceZone()} />;
}

/** The screen of a settings route id; SCR-003 for an id this module does not own. */
export function SettingsRoute({ routeId }: { routeId: string }): ReactElement {
  if (__FEATURE_F_009__ && routeId === 'RT-70') {
    return (
      <RouteGuard auth="signedIn" features={['F-009']}>
        <WithBack parent={PATHS.account}>
          <NotificationSettingsScreen
            {...(__FEATURE_F_040__ ? { mealRemindersHref: href(SETTINGS_PATHS.reminders) } : {})}
          />
        </WithBack>
      </RouteGuard>
    );
  }
  if (__FEATURE_F_009__ && __FEATURE_F_040__ && routeId === 'RT-71') {
    return (
      <RouteGuard auth="signedIn" features={['F-009', 'F-040']}>
        <WithBack parent={SETTINGS_PATHS.notifications}>
          <RemindersRoute />
        </WithBack>
      </RouteGuard>
    );
  }
  return <NotFound />;
}
