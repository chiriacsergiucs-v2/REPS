// The workouts route and tab (ADR-032, Task 708): /strength.
import { PresetList } from '../../../src/features/dashboard/PresetList.tsx';
import { WorkoutsScreen } from '../../../src/features/strength/WorkoutsScreen.tsx';

export default function WorkoutsRoute() {
  // Training First (F-098, ADR-053), below the history; the start card is the screen's own, so the preset's is left out.
  return <WorkoutsScreen summary={<PresetList preset="training" omit={['workout_start']} />} />;
}
