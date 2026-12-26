// The client home dashboard on SCR-010 (F-098, ADR-033, Tasks 757, 758 and 763): the shared host with the client-home
// registry and views. The additional widgets (Task 763) load as their own chunk right after first paint; until then the
// default layout shows and the stored one is not read, so nothing is dropped by mistake and the start bundle stays within
// its budget (D-481).
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { logUnexpected } from '@reps/shared/logger';
import { KitStateView } from '../../ui-kit/index.ts';
import { presetLayout } from '@reps/shared/dashboard-presets';
import { useServices } from '../services.tsx';
import { CLIENT_HOME_ENABLED, CLIENT_HOME_REGISTRY, CLIENT_HOME_VIEWS, clientHomeTitle } from './client-home.tsx';
import { DashboardHost } from './DashboardHost.tsx';
import { WIDGET_SPECS } from './specs.ts';

type More = typeof import('./client-home-more.tsx');

export function ClientHome({ banner = null }: { banner?: ReactNode }): ReactElement | null {
  const { account } = useServices();
  // null while loading; 'failed' when the chunk did not load: the stored layout is then never read (it may hold widgets
  // this code cannot name, and dropping them would lose them on the next save); the default layout stays and a save
  // answers with the stored one instead of overwriting it (AC-F098-08).
  const [more, setMore] = useState<More | 'failed' | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    void import('./client-home-more.tsx').then(setMore, () => {
      logUnexpected({ source: 'client_home', code: 'widget_chunk_load' });
      setMore('failed');
    });
  }, [attempt]);
  const set = useMemo(() => {
    const extra = more && more !== 'failed' ? more : null;
    return {
      registry: extra ? [...CLIENT_HOME_REGISTRY, ...extra.MORE_REGISTRY] : CLIENT_HOME_REGISTRY,
      views: extra ? { ...CLIENT_HOME_VIEWS, ...extra.MORE_VIEWS } : CLIENT_HOME_VIEWS,
      known: extra ? [...WIDGET_SPECS, ...extra.MORE_KNOWN] : WIDGET_SPECS,
      enabled: extra ? new Set([...CLIENT_HOME_ENABLED, ...extra.MORE_ENABLED]) : CLIENT_HOME_ENABLED,
      titleOf: (type: string) => extra?.moreTitle(type) ?? clientHomeTitle(type),
      // Daily Command Center (ADR-053). Before the second chunk answers it holds the first chunk's widgets only.
      defaults: presetLayout('daily', extra ? [...CLIENT_HOME_REGISTRY, ...extra.MORE_REGISTRY] : CLIENT_HOME_REGISTRY),
    };
  }, [more]);
  return account ? (
    <DashboardHost
      key={account.id}
      surface="client_home"
      accountId={account.id}
      registry={set.registry}
      views={set.views}
      known={set.known}
      enabled={set.enabled}
      titleOf={set.titleOf}
      ready={more !== null && more !== 'failed'}
      banner={
        more === 'failed' ? (
          <>
            {banner}
            <KitStateView
              state={{
                kind: 'error',
                text: tWidgets('dashboard.moreFailed'),
                retryLabel: t('action.retry'),
                onRetry: () => {
                  setMore(null);
                  setAttempt((n) => n + 1);
                },
              }}
            />
          </>
        ) : (
          banner
        )
      }
      defaults={set.defaults}
    />
  ) : null;
}
