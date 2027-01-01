// The dashboard host of one surface (F-098, ADR-033, Tasks 757, 758 and 761): "Personalizează", the banner slot, the
// status line (dropped widgets, conflict, a save that did not go through), CMP-213 and, in edit mode, the controls under
// the list. Offline, "Personalizează" is unavailable with `k:dashboard.offline` (ADR-010). The edit UI is its own chunk,
// loaded on "Personalizează", so the start bundle stays in its budget (D-481). SCR-010 and SCR-069 differ only in the
// registry, the views, the account's enabled features and the empty text.
import { useEffect, useMemo, useRef, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import type { Surface, WidgetRegistry } from '@reps/shared/dashboard';
import type { AccountId } from '@reps/shared/ids';
import { Button, lazySection, useDiscardGuard } from '../../ui-kit/index.ts';
import { useOnlineStatus, useServices } from '../services.tsx';
import { DashboardGrid, type WidgetViews } from './DashboardGrid.tsx';
import { QuietWidgets } from './quiet-widgets.ts';
import type { Dashboard } from './useDashboard.ts';
import type { EditContext } from './edit-context.ts';
import { WIDGET_SPECS } from './specs.ts';
import { useDashboard, type DashboardInput } from './useDashboard.ts';

const loadEdit = () => import('./EditMode.tsx');
const WidgetToolbar = lazySection(() => loadEdit().then((m) => m.WidgetToolbar));
const EditControls = lazySection(() => loadEdit().then((m) => m.EditControls));

export type DashboardHostProps = {
  surface: Surface;
  accountId: AccountId;
  /** The surface's offer in this build: enabled features only. */
  registry: WidgetRegistry;
  views: WidgetViews;
  /** Every type the app knows, enabled or not; defaults to the base registry. */
  known?: WidgetRegistry;
  ready?: boolean;
  connections?: DashboardInput['connections'];
  enabled: ReadonlySet<string>;
  titleOf: (type: string) => string;
  banner?: ReactNode;
  /** Shown when the list holds no widget (SCR-069 Empty); rendered by the screen, so first paint does not carry it. */
  empty?: (dashboard: Dashboard, online: boolean) => ReactNode;
  /** The surface's default layout (the client home: Daily Command Center). */
  defaults?: DashboardInput['defaults'];
};

export function DashboardHost({
  surface,
  accountId,
  registry,
  views,
  known = WIDGET_SPECS,
  ready = true,
  connections,
  enabled,
  titleOf,
  banner = null,
  empty,
  defaults,
}: DashboardHostProps): ReactElement {
  const { data } = useServices();
  const online = useOnlineStatus();
  const dashboard = useDashboard({
    surface,
    accountId,
    identity: data.identity,
    registry,
    known,
    enabled,
    titleOf,
    ready,
    ...(connections ? { connections } : {}),
    ...(defaults ? { defaults } : {}),
  });
  // Leaving with a changed layout not saved asks first.
  const discard = useDiscardGuard(dashboard.editing && dashboard.canUndo);
  const ctx: EditContext = useMemo(
    () => ({ dashboard, registry, titleOf, views, accountId, enabled, connections }),
    [dashboard, registry, titleOf, views, accountId, enabled, connections],
  );
  // Leaving edit mode removes the focused control: focus goes back to "Personalizează".
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !dashboard.editing && document.activeElement === document.body)
      editButton.current?.focus();
    wasEditing.current = dashboard.editing;
  }, [dashboard.editing]);
  // The client home starts with its cards (the Astăzi drawing); the trainer home keeps the button on top.
  const customize =
    dashboard.editing || !ready ? null : (
      <Button
        buttonRef={editButton}
        variant="text"
        onPress={dashboard.edit}
        {...(online ? {} : { blockedReason: t('dashboard.offline') })}
      >
        {t('dashboard.edit')}
      </Button>
    );
  return (
    <>
      {surface === 'client_home' ? null : customize}
      {banner}
      <p role="status" className="dashboard__message">
        {dashboard.message}
      </p>
      {dashboard.layout.widgets.length === 0 ? empty?.(dashboard, online) : null}
      <QuietWidgets value={dashboard.editing}>
        <DashboardGrid
          layout={dashboard.layout}
          views={views}
          toolbar={
            dashboard.editing
              ? (placement, index) => <WidgetToolbar ctx={ctx} placement={placement} index={index} />
              : undefined
          }
        />
      </QuietWidgets>
      {dashboard.editing ? <EditControls ctx={ctx} /> : null}
      {surface === 'client_home' ? customize : null}
      {discard}
    </>
  );
}
