// Route /friends/group/[groupId] (web RT-94): one support group.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_139 } from '../../../../src/features/feature-constants.ts';
import { GroupNotFound, GroupScreen } from '../../../../src/features/social/GroupScreen.tsx';

export default function GroupRoute() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  if (!FEATURE_F_139) return <Redirect href="/account" />;
  const id = parseUuid(groupId ?? '');
  return id.ok ? <GroupScreen groupId={id.value} /> : <GroupNotFound />;
}
