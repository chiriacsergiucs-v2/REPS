// What edit mode's controls work on (CMP-214, CMP-215 and the layout tools of ADR-054).
import type { ConnectionGrants, WidgetRegistry } from '@reps/shared/dashboard';
import type { AccountId } from '@reps/shared/ids';
import type { WidgetViews } from './DashboardGrid.tsx';
import type { Dashboard } from './useDashboard.ts';

export type EditContext = {
  dashboard: Dashboard;
  registry: WidgetRegistry;
  titleOf: (type: string) => string;
  /** The views, for a type's config chooser (Task 763). */
  views: WidgetViews;
  /** What the layout tools save under and check a saved layout against (ADR-054). */
  accountId: AccountId;
  enabled: ReadonlySet<string>;
  connections?: (() => Promise<readonly ConnectionGrants[] | null>) | undefined;
};
