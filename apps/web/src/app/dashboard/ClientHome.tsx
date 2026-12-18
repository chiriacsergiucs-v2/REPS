// The client home dashboard on SCR-010 (F-098, ADR-033, Tasks 757 and 758): "Personalizează" after the date, the
// connection banner slot, the status line (dropped widgets, conflict, a save that did not go through), CMP-213 and, in
// edit mode, the controls under the list. Offline, "Personalizează" is unavailable with `k:dashboard.offline` (ADR-010).
// The edit UI is its own chunk, loaded on "Personalizează", so the start bundle stays in its budget (D-481).
import { lazy, Suspense, useMemo, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { Button } from '../../ui-kit/index.ts';
import { useOnlineStatus, useServices } from '../services.tsx';
import { CLIENT_HOME_ENABLED, CLIENT_HOME_REGISTRY, CLIENT_HOME_VIEWS, clientHomeTitle } from './client-home.tsx';
import { DashboardGrid } from './DashboardGrid.tsx';
import type { EditContext } from './EditMode.tsx';
import { WIDGET_SPECS } from './specs.ts';
import { useDashboard } from './useDashboard.ts';

const loadEdit = () => import('./EditMode.tsx');
const WidgetToolbar = lazy(() => loadEdit().then((m) => ({ default: m.WidgetToolbar })));
const EditControls = lazy(() => loadEdit().then((m) => ({ default: m.EditControls })));

function Home({ accountId, banner }: { accountId: AccountId; banner: ReactNode }): ReactElement {
  const { data } = useServices();
  const online = useOnlineStatus();
  const dashboard = useDashboard({
    surface: 'client_home',
    accountId,
    identity: data.identity,
    registry: CLIENT_HOME_REGISTRY,
    known: WIDGET_SPECS,
    enabled: CLIENT_HOME_ENABLED,
    titleOf: clientHomeTitle,
  });
  const ctx: EditContext = useMemo(
    () => ({ dashboard, registry: CLIENT_HOME_REGISTRY, titleOf: clientHomeTitle }),
    [dashboard],
  );
  return (
    <>
      {dashboard.editing ? null : (
        <Button variant="text" onPress={dashboard.edit} {...(online ? {} : { blockedReason: t('dashboard.offline') })}>
          {t('dashboard.edit')}
        </Button>
      )}
      {banner}
      {dashboard.message ? (
        <p role="status" className="dashboard__message">
          {dashboard.message}
        </p>
      ) : null}
      <DashboardGrid
        layout={dashboard.layout}
        views={CLIENT_HOME_VIEWS}
        toolbar={
          dashboard.editing
            ? (placement, index) => (
                <Suspense fallback={null}>
                  <WidgetToolbar ctx={ctx} placement={placement} index={index} />
                </Suspense>
              )
            : undefined
        }
      />
      {dashboard.editing ? (
        <Suspense fallback={null}>
          <EditControls ctx={ctx} />
        </Suspense>
      ) : null}
    </>
  );
}

export function ClientHome({ banner = null }: { banner?: ReactNode }): ReactElement | null {
  const { account } = useServices();
  return account ? <Home key={account.id} accountId={account.id} banner={banner} /> : null;
}
