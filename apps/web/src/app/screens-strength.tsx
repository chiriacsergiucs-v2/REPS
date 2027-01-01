// Production's strength route: the strength screens with what other domains show on them. Loaded on demand as its own
// route chunk (production.tsx, G-092).
import type { ReactElement } from 'react';
import { PresetDashboard } from './dashboard/PresetDashboard.tsx';
import { SessionCoachingSlot } from './session-coaching-slot.tsx';
import { StrengthScreens } from './strength-screens.tsx';

export function StrengthRoute({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement {
  return (
    <StrengthScreens
      routeId={routeId}
      params={params}
      summary={<PresetDashboard preset="training" omit={['workout_start']} quiet />}
      Coaching={SessionCoachingSlot}
    />
  );
}
