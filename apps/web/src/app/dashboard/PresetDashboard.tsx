// A fixed layout (F-098, ADR-053): Training First below the workout history and Progress Hub on its own page. It draws the
// client home's widgets in the preset's order; editing stays on the home page. Like the home page it loads the widget
// chunk after first paint, so a chunk that does not load leaves the screen around it usable.
import { useEffect, useState, type ReactElement } from 'react';
import { presetLayout, type PresetId } from '@reps/shared/dashboard-presets';
import { LoadingState } from '../../ui-kit/index.ts';
import { CLIENT_HOME_REGISTRY, CLIENT_HOME_VIEWS } from './client-home.tsx';
import { DashboardGrid } from './DashboardGrid.tsx';
import { QuietWidgets } from './quiet-widgets.ts';

type More = typeof import('./client-home-more.tsx');

export function PresetDashboard({
  preset,
  omit = [],
  quiet = false,
}: {
  preset: PresetId;
  omit?: readonly string[];
  /** The page around the widgets has its own main action. */
  quiet?: boolean;
}): ReactElement {
  // null while loading; 'failed' draws the widgets of the first chunk only.
  const [more, setMore] = useState<More | 'failed' | null>(null);
  useEffect(() => {
    void import('./client-home-more.tsx').then(setMore, () => setMore('failed'));
  }, []);
  if (more === null) return <LoadingState rows={3} />;
  const extra = more === 'failed' ? null : more;
  const layout = presetLayout(preset, [...CLIENT_HOME_REGISTRY, ...(extra?.MORE_REGISTRY ?? [])]);
  return (
    <QuietWidgets value={quiet}>
      <DashboardGrid
        layout={{ ...layout, widgets: layout.widgets.filter((w) => !omit.includes(w.type)) }}
        views={{ ...CLIENT_HOME_VIEWS, ...extra?.presetViews(preset) }}
      />
    </QuietWidgets>
  );
}
