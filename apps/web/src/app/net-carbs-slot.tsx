// The net-carbohydrate toggle (Task 305, PF-021) for the day view and the journal's day summary, in its own chunk so the
// start bundle stays within its budget (QG-18, D-481), as the macro lines are (MacroTotalsLazy). Composition only: the
// screen takes the adapter as a prop (UI-D02). Used only behind F-094 Nutrient values on food entries (fibre is a
// nutrient value), so a build without it carries no code for it (ADR-015).
import { lazy, Suspense, type ReactElement } from 'react';
import type { NetCarbsSlotProps } from './net-carbs-bound.tsx';

const Loaded = lazy(() => import('./net-carbs-bound.tsx').then((m) => ({ default: m.NetCarbsBound })));

export function NetCarbsSlot(props: NetCarbsSlotProps): ReactElement {
  return (
    <Suspense fallback={null}>
      <Loaded {...props} />
    </Suspense>
  );
}
