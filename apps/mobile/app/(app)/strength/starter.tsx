// A received starter routine (F-066, Task 1042; web RT-134): /strength/starter.
import { Redirect } from 'expo-router';
import { FEATURE_F_018, FEATURE_F_066 } from '../../../src/features/feature-constants.ts';
import { StarterRoutineScreen } from '../../../src/features/coaching/starter-routine-screen.tsx';

export default function Route() {
  return FEATURE_F_066 && FEATURE_F_018 ? <StarterRoutineScreen /> : <Redirect href="/account" />;
}
