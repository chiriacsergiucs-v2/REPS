// CMP-213 DashboardGrid (components.md §3; F-098, ADR-033, Task 757): lays the widgets of a layout out in list order on
// 2 columns (S one column, M and L both, L two rows; nothing is reordered to fill a gap, Question 768) and wraps each in
// CMP-214. It never decides validity: the host passes a layout the model returned (C-PL-06). A placement whose type has
// no view here is not drawn; reconcile has already dropped it and the host tells the user (AC-F098-05). Lives in
// `src/app`, the only place that composes domains (UI-D02). In edit mode the host passes each widget's toolbar (Task 758).
import type { ReactElement, ReactNode } from 'react';
import type { DashboardLayout, WidgetPlacement } from '@reps/shared/dashboard';
import { WidgetFrame } from './WidgetFrame.tsx';

/** The render half of a registry entry (ADR-033 decision 1). */
export type WidgetView = {
  readonly title: () => string;
  readonly render: (placement: WidgetPlacement) => ReactNode;
  /** A type with config: the chooser shown by "Configurează" and when the widget is added; it calls `onPick` with the config. */
  readonly configure?: (onPick: (config: Readonly<Record<string, string>>) => void) => ReactNode;
};

export type WidgetViews = Readonly<Record<string, WidgetView>>;

export function DashboardGrid({
  layout,
  views,
  toolbar,
}: {
  layout: DashboardLayout;
  views: WidgetViews;
  /** Edit mode: the toolbar of the widget at `index`. */
  toolbar?: ((placement: WidgetPlacement, index: number) => ReactNode) | undefined;
}): ReactElement {
  return (
    <div className="dashboard-grid">
      {layout.widgets.map((placement, index) => {
        const view = views[placement.type];
        return view ? (
          <WidgetFrame
            key={placement.id}
            title={view.title()}
            type={placement.type}
            size={placement.size}
            toolbar={toolbar?.(placement, index)}
          >
            {view.render(placement)}
          </WidgetFrame>
        ) : null;
      })}
    </div>
  );
}
