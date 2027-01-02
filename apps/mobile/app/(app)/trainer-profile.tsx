// Route /trainer-profile (web RT-96, SCR-121): the own public trainer profile.
import { Redirect } from 'expo-router';
import { ProfileEditorScreen } from '../../src/features/discovery/ProfileEditorScreen.tsx';
import { FEATURE_F_076 } from '../../src/features/feature-constants.ts';

export default function TrainerProfileRoute() {
  return FEATURE_F_076 ? <ProfileEditorScreen /> : <Redirect href="/account" />;
}
