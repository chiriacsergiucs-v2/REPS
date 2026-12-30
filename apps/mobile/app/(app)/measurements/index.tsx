// Route /measurements (Task 357, F-140): the body measurements.
import { Redirect } from 'expo-router';
import { MeasurementListScreen } from '../../../src/features/body/MeasurementListScreen.tsx';
import { FEATURE_F_140 } from '../../../src/features/feature-constants.ts';

export default function MeasurementsRoute() {
  return FEATURE_F_140 ? <MeasurementListScreen /> : <Redirect href="/account" />;
}
