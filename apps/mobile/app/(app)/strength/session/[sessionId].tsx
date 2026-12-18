// The athlete's session route (Task 746): /strength/session/:sessionId. Task 743: AthleteSessionCoaching (SessionCoaching in client
// mode) is mounted through the `coaching` prop of SessionScreen, below the sets.
import { parseUuid } from '@reps/shared/ids';
import { useLocalSearchParams } from 'expo-router';
import { AthleteSessionCoaching } from '../../../../src/features/coaching/index.ts';
import { SessionScreen } from '../../../../src/features/strength/SessionScreen.tsx';
import { StrengthNotFound } from '../../../../src/features/strength/NotFound.tsx';

export default function SessionRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const id = parseUuid(sessionId ?? '');
  return id.ok ? (
    <SessionScreen sessionId={id.value} coaching={<AthleteSessionCoaching sessionId={id.value} />} />
  ) : (
    <StrengthNotFound />
  );
}
