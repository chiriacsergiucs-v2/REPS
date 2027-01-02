// Route /friends (web RT-92): friends and support groups.
import { Redirect } from 'expo-router';
import { FEATURE_F_139 } from '../../../src/features/feature-constants.ts';
import { FriendsListScreen } from '../../../src/features/social/FriendsListScreen.tsx';

export default function FriendsRoute() {
  return FEATURE_F_139 ? <FriendsListScreen /> : <Redirect href="/account" />;
}
