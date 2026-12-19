// The registries of the Expo app's two dashboard surfaces (F-098, Task 759): every type the shared specs name (so a layout
// saved on the web validates and keeps the widgets this app cannot draw yet), and the features this app has enabled. The
// widgets the app draws are in `views.tsx`; only those can be added here.
import { MORE_SPECS } from '@reps/shared/dashboard-specs-more';
import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';
import { TRAINER_SPECS } from '@reps/shared/dashboard-specs-trainer';
import type { WidgetRegistry } from '@reps/shared/dashboard';
import { t } from '@reps/i18n';
import { CLIENT_HOME_VIEWS, TRAINER_HOME_VIEWS } from './views.tsx';

export const CLIENT_HOME_REGISTRY: WidgetRegistry = [...WIDGET_SPECS, ...MORE_SPECS];
export const TRAINER_HOME_REGISTRY: WidgetRegistry = TRAINER_SPECS;

/** Every feature of the specs is treated as enabled: the app has no per-feature switch yet, and a widget it cannot draw stays hidden. */
export const ALL_ENABLED: ReadonlySet<string> = new Set(
  [...CLIENT_HOME_REGISTRY, ...TRAINER_HOME_REGISTRY].map((spec) => spec.feature),
);

export function homeTitle(type: string): string {
  const own = CLIENT_HOME_VIEWS[type] ?? TRAINER_HOME_VIEWS[type];
  return own ? own.title() : t('dashboard.unknownWidget');
}
