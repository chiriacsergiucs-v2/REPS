// Route /measurements/calculator (web RT-111, SCR-147): the body calculator.
import { Redirect } from 'expo-router';
import { BodyCalculatorScreen } from '../../../src/features/body/BodyCalculatorScreen.tsx';
import { FEATURE_F_141 } from '../../../src/features/feature-constants.ts';

export default function CalculatorRoute() {
  return FEATURE_F_141 ? <BodyCalculatorScreen /> : <Redirect href="/account" />;
}
