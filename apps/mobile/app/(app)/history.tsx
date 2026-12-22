// The history route (SCR-065, Task 897): /history.
import { Redirect } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_018 } from '../../src/features/overview/feature-constants.ts';
import { HistoryScreen } from '../../src/features/overview/HistoryScreen.tsx';

export default function Route() {
  return FEATURE_F_017 && FEATURE_F_018 ? <HistoryScreen /> : <Redirect href="/account" />;
}
