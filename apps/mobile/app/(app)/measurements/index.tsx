// Route /measurements (Task 357, F-141): the body measurements.
import { Redirect } from 'expo-router';
import { MeasurementListScreen } from '../../../src/features/body/MeasurementListScreen.tsx';
import { FEATURE_F_141 } from '../../../src/features/feature-constants.ts';

export default function MeasurementsRoute() {
  return FEATURE_F_141 ? <MeasurementListScreen /> : <Redirect href="/account" />;
}
