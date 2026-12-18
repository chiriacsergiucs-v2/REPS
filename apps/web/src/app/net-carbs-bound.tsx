// The net-carbohydrate toggle (Task 305, PF-021) bound to its data adapter. Loaded on demand by net-carbs-slot.tsx.
import type { ComponentProps, ReactElement } from 'react';
import { foodSettings, NetCarbsSection } from '../domains/food/index.ts';

export type NetCarbsSlotProps = Omit<ComponentProps<typeof NetCarbsSection>, 'settings'>;

export function NetCarbsBound(props: NetCarbsSlotProps): ReactElement {
  return <NetCarbsSection {...props} settings={foodSettings} />;
}
