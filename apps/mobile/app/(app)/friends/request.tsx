// Route /friends/request (web RT-93): add a friend by their code.
import { Redirect } from 'expo-router';
import { FEATURE_F_139 } from '../../../src/features/feature-constants.ts';
import { FriendRequestScreen } from '../../../src/features/social/FriendRequestScreen.tsx';

export default function FriendRequestRoute() {
  return FEATURE_F_139 ? <FriendRequestScreen /> : <Redirect href="/account" />;
}
