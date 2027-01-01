// RT-129 SCR-132 /food/received-templates (web: /mancare/sabloane); closed like the web route when a feature constant is off.
import { Redirect } from 'expo-router';
import { ReceivedTemplatesScreen } from '../../../src/features/food/ReceivedTemplatesScreen.tsx';
import { FEATURE_F_020, FEATURE_F_044, FEATURE_F_099 } from '../../../src/features/feature-constants.ts';

export default function Route() {
  return FEATURE_F_020 && FEATURE_F_044 && FEATURE_F_099 ? <ReceivedTemplatesScreen /> : <Redirect href="/food" />;
}
