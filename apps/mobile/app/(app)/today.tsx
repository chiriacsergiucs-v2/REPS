// RT-110 SCR-146 /today: the day's checklist (F-109); closed while the feature is not selected, as on the web.
import { Redirect } from 'expo-router';
import { TodayScreen } from '../../src/features/dashboard/TodayScreen.tsx';
import { FEATURE_F_109 } from '../../src/features/feature-constants.ts';

export default function Route() {
  return FEATURE_F_109 ? <TodayScreen /> : <Redirect href="/journal" />;
}
