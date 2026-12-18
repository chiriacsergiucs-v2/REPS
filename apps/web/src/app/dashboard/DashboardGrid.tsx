// CMP-213 DashboardGrid (components.md §3; F-098, ADR-033, Task 757): lays the widgets of a layout out in list order on
// 2 columns (S one column, M and L both, L two rows; nothing is reordered to fill a gap, Question 768) and wraps each in
// CMP-214. It never decides validity: the host passes a layout the model returned (C-PL-06). A placement whose type has
// no view here is not drawn; reconcile has already dropped it and the host tells the user (AC-F098-05). Lives in
// `src/app`, the only place that composes domains (UI-D02). Edit mode is Task 758.
import type { ReactElement, ReactNode } from 'react';
import type { DashboardLayout, WidgetPlacement } from '@reps/shared/dashboard';
import { WidgetFrame } from './WidgetFrame.tsx';

/** The render half of a registry entry (ADR-033 decision 1). */
export type WidgetView = {
  readonly title: () => string;
  readonly render: (placement: WidgetPlacement) => ReactNode;
};

export type WidgetViews = Readonly<Record<string, WidgetView>>;

export function DashboardGrid({ layout, views }: { layout: DashboardLayout; views: WidgetViews }): ReactElement {
  return (
    <div className="dashboard-grid">
      {layout.widgets.map((placement) => {
        const view = views[placement.type];
        return view ? (
          <WidgetFrame key={placement.id} title={view.title()} size={placement.size}>
            {view.render(placement)}
          </WidgetFrame>
        ) : null;
      })}
    </div>
  );
}
