// The net-carbohydrate toggle (Task 305, PF-021) bound to its data adapter, for the food day view (SCR-011). Composition
// only: the screen takes the adapter as a prop (UI-D02). Used only behind F-094 Nutrient values on food entries (fibre is
// a nutrient value), so a build without it carries no code for it (ADR-015). Not on the journal's summary (SCR-010): the
// start bundle is at its gzip budget (D-481), so the toggle lives in the food route chunk.
import type { ComponentProps, ReactElement } from 'react';
import { foodSettings } from '@reps/domain-food';
import { NetCarbsSection } from '../domains/food/index.ts';

export function NetCarbsSlot(props: Omit<ComponentProps<typeof NetCarbsSection>, 'settings'>): ReactElement {
  return <NetCarbsSection {...props} settings={foodSettings} />;
}
