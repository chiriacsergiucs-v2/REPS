// One support group (Task 1070; web: GroupScreen): its members, the owner's invitations of friends, and leaving. A group
// the person may not see reads exactly like one that does not exist.
import { socialData } from '@reps/domain-social';
import { t, uniqueNames } from '@reps/i18n';
import { tSocial } from '@reps/i18n/social';
import type { Uuid } from '@reps/shared/ids';
import {
  AppText,
  BackControl,
  Button,
  Card,
  ConfirmDialog,
  List,
  ListRow,
  OfflineBanner,
  Screen,
  StatusBanner,
  TextButton,
  useTheme,
} from '@reps/ui-native';
import { router, useNavigation } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { useAccount } from '../../session/session.tsx';
import { PullToRefresh } from '../PullToRefresh.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { FRIEND_REQUEST_HREF } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { toFriends, useSocialCommand } from './shared.ts';

const back = <BackControl label={t('action.back')} onPress={toFriends} />;

/** Also the answer for a link whose group id is not one. */
export function GroupNotFound() {
  return (
    <Screen scroll>
      {back}
      <AppText variant="title">{tSocial('social.group.heading')}</AppText>
      <AppText color="muted">{tSocial('social.group.notFound')}</AppText>
    </Screen>
  );
}

export function GroupScreen({ groupId }: { groupId: Uuid }) {
  const theme = useTheme();
  const accountId = useAccount().id;
  const online = useOnline();
  const navigation = useNavigation();
  const [group, reload, refresh] = useLoad(() => socialData.getGroup({ groupId }), { key: `${accountId}|${groupId}` });
  const [friends, reloadFriends, refreshFriends] = useLoad(() => socialData.overview(), { key: accountId });
  const { run, busy, failure } = useSocialCommand(accountId, () => {
    reload();
    reloadFriends();
  });
  const [invited, setInvited] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [removing, setRemoving] = useState<{ memberId: Uuid; invited: boolean } | null>(null);

  if (group.status === 'error' && group.error.kind === 'not_found') return <GroupNotFound />;
  if (group.status !== 'ready') {
    return (
      <Screen scroll>
        {back}
        <AppText variant="title">{tSocial('social.group.heading')}</AppText>
        {group.status === 'loading' ? <LoadingLine /> : <RetryBlock error={group.error} onRetry={reload} />}
      </Screen>
    );
  }
  const { name, role, members } = group.value;
  const owner = role === 'owner';
  const accepted =
    friends.status === 'ready' ? friends.value.friends.filter((friend) => friend.state === 'accepted') : [];
  // Two people shown under one name get an ordinal, so that each button says which one it acts on.
  const memberNames = uniqueNames(members.map((member) => member.name ?? tSocial('social.friends.unnamed')));
  const friendNames = uniqueNames(accepted.map((friend) => friend.name ?? tSocial('social.friends.unnamed')));

  const invite = (friendshipId: Uuid) => {
    const input = { groupId, friendshipId };
    setInvited(false);
    void run(
      'social_invite_to_group',
      input,
      (opts) => socialData.inviteToGroup(input, opts),
      (error) => (error.kind === 'invalid' && error.code === 'already_member' ? tSocial('social.group.already') : null),
    ).then((ok) => {
      if (!ok) return;
      setInvited(true);
      reload();
    });
  };
  const removeMember = (memberId: Uuid) => {
    const input = { groupId, memberId };
    setInvited(false);
    void run('social_remove_group_member', input, (opts) => socialData.removeGroupMember(input, opts)).then(
      (ok) => ok && reload(),
    );
  };
  const leave = () =>
    void run('social_leave_group', { groupId }, (opts) => socialData.leaveGroup({ groupId }, opts)).then(
      // Not when the person already went back while the answer was on its way.
      (ok) => ok && navigation.isFocused() && toFriends(),
    );

  return (
    <Screen scroll refreshControl={<PullToRefresh onRefresh={() => Promise.all([refresh(), refreshFriends()])} />}>
      {back}
      <AppText variant="title">{name}</AppText>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      {failure ? <StatusBanner tone="error" message={failure} /> : null}
      {invited ? <StatusBanner message={tSocial('social.group.invitedDone')} /> : null}
      <Card title={tSocial('social.group.members')}>
        <List plain>
          {members.map((member, index) => {
            const memberId = member.isMe ? null : member.memberId;
            const pending = member.state === 'invited';
            return (
              <View
                key={member.memberId ?? index}
                style={{ paddingHorizontal: theme.spacing.space4, paddingVertical: theme.spacing.space2 }}
              >
                <AppText>
                  {[
                    member.isMe ? tSocial('social.group.me') : (member.name ?? tSocial('social.friends.unnamed')),
                    tSocial(
                      pending
                        ? 'social.group.pending'
                        : member.role === 'owner'
                          ? 'social.group.owner'
                          : 'social.group.member',
                    ),
                  ].join(' · ')}
                </AppText>
                {memberId ? (
                  <TextButton
                    tone="ink"
                    label={tSocial(pending ? 'social.group.cancelInvite' : 'social.group.remove', {
                      name: memberNames[index] ?? '',
                    })}
                    disabled={busy}
                    onPress={() => setRemoving({ memberId, invited: pending })}
                  />
                ) : null}
              </View>
            );
          })}
        </List>
      </Card>
      {owner && friends.status === 'loading' ? <LoadingLine /> : null}
      {owner && friends.status === 'error' ? <RetryBlock error={friends.error} onRetry={reloadFriends} /> : null}
      {owner && friends.status === 'ready' && accepted.length === 0 ? (
        <Card>
          <AppText color="muted">{tSocial('social.group.noFriends')}</AppText>
          <List plain>
            <ListRow title={tSocial('social.request.title')} onPress={() => router.push(FRIEND_REQUEST_HREF)} />
          </List>
        </Card>
      ) : null}
      {owner
        ? accepted.map((friend, index) => (
            <Button
              key={friend.friendshipId}
              variant="secondary"
              label={tSocial('social.group.invite', { name: friendNames[index] ?? '' })}
              disabled={busy}
              onPress={() => invite(friend.friendshipId)}
            />
          ))
        : null}
      <Button
        variant="danger"
        label={tSocial(owner ? 'social.group.delete' : 'social.group.leave')}
        disabled={busy}
        onPress={() => setLeaving(true)}
      />
      <ConfirmDialog
        open={removing !== null}
        title={tSocial(removing?.invited ? 'social.group.cancelInviteConfirm' : 'social.group.removeConfirm')}
        confirmLabel={tSocial(removing?.invited ? 'social.group.cancelInviteAction' : 'social.group.removeAction')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setRemoving(null);
          if (removing) removeMember(removing.memberId);
        }}
        onCancel={() => setRemoving(null)}
      />
      <ConfirmDialog
        open={leaving}
        title={tSocial(owner ? 'social.group.deleteConfirm' : 'social.group.leaveConfirm')}
        confirmLabel={tSocial(owner ? 'social.group.delete' : 'social.group.leave')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setLeaving(false);
          leave();
        }}
        onCancel={() => setLeaving(false)}
      />
    </Screen>
  );
}
