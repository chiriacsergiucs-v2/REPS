// Friends and support groups (Task 1070; web: FriendsListScreen): the person's code, requests, friends, blocked people
// and groups. A friend's name shows only when the database returns it (the friend chose to share it). The friend code is
// a secret the person hands over: it is shown and shared, never logged or stored on the device.
import { GROUP_NAME_MAX, socialData, type Friendship } from '@reps/domain-social';
import { t, uniqueNames } from '@reps/i18n';
import { tSocial } from '@reps/i18n/social';
import {
  AppText,
  BackControl,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  List,
  ListRow,
  OfflineBanner,
  Screen,
  StatusBanner,
  type SubmitAttempt,
  TextButton,
  TextField,
  useSubmitErrors,
  useTheme,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Share, View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { useAccount } from '../../session/session.tsx';
import { PullToRefresh } from '../PullToRefresh.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { FRIEND_REQUEST_HREF, groupHref } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { useSocialCommand } from './shared.ts';

/** One entry of a list inside a card, with its own controls. */
function Entry({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        gap: theme.spacing.space2,
        paddingHorizontal: theme.spacing.space4,
        paddingVertical: theme.spacing.space4,
      }}
    >
      {children}
    </View>
  );
}

const itemAction = (action: string, item: string) => t('a11y.itemAction', { action, item });
const nameOf = (friend: Friendship) => friend.name ?? tSocial('social.friends.unnamed');
const incomingOf = (friend: Friendship) => friend.state === 'pending' && !friend.requestedByMe;
const headingOf = (friend: Friendship) =>
  friend.state === 'accepted'
    ? nameOf(friend)
    : tSocial(incomingOf(friend) ? 'social.friends.incoming' : 'social.friends.outgoing');
const removeLabel = (friend: Friendship) =>
  tSocial(
    friend.state === 'accepted'
      ? 'social.friends.remove'
      : incomingOf(friend)
        ? 'social.friends.decline'
        : 'social.friends.cancel',
  );

export function FriendsListScreen() {
  const accountId = useAccount().id;
  const online = useOnline();
  const [overview, reload, refresh] = useLoad(() => socialData.overview(), { key: accountId });
  const { run, busy, failure } = useSocialCommand(accountId, reload);
  const [shareOnAccept, setShareOnAccept] = useState<ReadonlySet<string>>(new Set());
  const [removing, setRemoving] = useState<Friendship | null>(null);
  const [blocking, setBlocking] = useState<Friendship | null>(null);
  const [rotating, setRotating] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupError, setGroupError] = useState<string | undefined>(undefined);
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);
  // Where the last command was pressed (a row id or a section), so its refusal shows beside that control.
  const [pressed, setPressed] = useState('');
  const press = (at: string) => {
    if (!busy) setPressed(at);
  };
  const after = (done: Promise<boolean>) => void done.then((ok) => ok && reload());

  const remove = (friend: Friendship) => {
    press(friend.friendshipId);
    const input = { friendshipId: friend.friendshipId };
    after(run('social_remove_friend', input, (opts) => socialData.removeFriend(input, opts)));
  };
  const block = (friend: Friendship) => {
    press(friend.friendshipId);
    const input = { friendshipId: friend.friendshipId };
    after(run('social_block_friend', input, (opts) => socialData.blockFriend(input, opts)));
  };
  const rotate = () => {
    press('code');
    after(run('social_rotate_friend_code', {}, (opts) => socialData.rotateFriendCode(opts)));
  };
  const createGroup = () => {
    if (busy) return;
    const name = groupName.trim();
    if (name === '' || name.length > GROUP_NAME_MAX) {
      const message = tSocial(name === '' ? 'social.group.nameRequired' : 'social.group.nameTooLong');
      setGroupError(message);
      setAttempt({ messages: [message], field: 'group' });
      return;
    }
    setGroupError(undefined);
    press('create');
    void run(
      'social_create_group',
      { name },
      (opts) => socialData.createGroup({ name }, opts),
      (error) => (error.kind === 'invalid' && error.code === 'too_many' ? tSocial('social.group.full') : null),
    ).then((ok) => {
      if (!ok) return;
      setGroupName('');
      reload();
    });
  };

  const data = overview.status === 'ready' ? overview.value : null;
  // Rows called the same get an ordinal, so that each row's controls have their own names (WCAG 2.4.6).
  const friendNames = uniqueNames((data?.friends ?? []).map(headingOf));
  const groupNames = uniqueNames((data?.groups ?? []).map((group) => group.name));
  const anchors = data
    ? [
        'code',
        'create',
        ...data.friends.map((f) => f.friendshipId),
        ...data.blocked.map((b) => b.blockId),
        ...data.groups.map((g) => g.groupId),
      ]
    : [];
  const refusalAt = (at: string) =>
    failure && pressed === at ? <StatusBanner tone="error" message={failure} /> : null;

  return (
    <Screen scroll refreshControl={<PullToRefresh onRefresh={refresh} />}>
      <BackControl
        label={t('action.back')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/account'))}
      />
      <AppText variant="title">{tSocial('social.friends.title')}</AppText>
      <AppText color="muted">{tSocial('social.friends.privacy')}</AppText>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      {/* The pressed row may be gone after a reload: its refusal then shows here. */}
      {failure && !anchors.includes(pressed) ? <StatusBanner tone="error" message={failure} /> : null}
      {overview.status === 'loading' ? <LoadingLine /> : null}
      {overview.status === 'error' ? <RetryBlock error={overview.error} onRetry={reload} /> : null}
      {data ? (
        <>
          <Card title={tSocial('social.friends.heading')}>
            {data.friends.length === 0 ? <AppText color="muted">{tSocial('social.friends.empty')}</AppText> : null}
            <List plain>
              {data.friends.map((friend, index) => {
                const id = friend.friendshipId;
                const incoming = incomingOf(friend);
                const row = friendNames[index] ?? headingOf(friend);
                return (
                  <Entry key={id}>
                    <AppText accessibilityRole="header" weight="600">
                      {headingOf(friend)}
                    </AppText>
                    {incoming && friend.name ? <AppText>{friend.name}</AppText> : null}
                    {incoming ? (
                      <Checkbox
                        label={tSocial('social.friends.shareName')}
                        accessibilityLabel={itemAction(tSocial('social.friends.shareName'), row)}
                        checked={shareOnAccept.has(id)}
                        disabled={busy}
                        onChange={(on) =>
                          setShareOnAccept((set) => {
                            const next = new Set(set);
                            if (on) next.add(id);
                            else next.delete(id);
                            return next;
                          })
                        }
                      />
                    ) : null}
                    {friend.state === 'accepted' ? (
                      <Checkbox
                        label={tSocial('social.friends.shareName')}
                        accessibilityLabel={itemAction(tSocial('social.friends.shareName'), row)}
                        checked={friend.visibility === 'name'}
                        disabled={busy}
                        onChange={(on) => {
                          const input = { friendshipId: id, visibility: on ? ('name' as const) : ('none' as const) };
                          press(id);
                          after(
                            run('social_set_friend_visibility', input, (opts) =>
                              socialData.setFriendVisibility(input, opts),
                            ),
                          );
                        }}
                      />
                    ) : null}
                    {incoming ? (
                      <Button
                        variant="secondary"
                        label={tSocial('social.friends.accept')}
                        accessibilityLabel={itemAction(tSocial('social.friends.accept'), row)}
                        disabled={busy}
                        onPress={() => {
                          const input = { friendshipId: id, shareName: shareOnAccept.has(id) };
                          press(id);
                          after(run('social_accept_friend', input, (opts) => socialData.acceptFriend(input, opts)));
                        }}
                      />
                    ) : null}
                    <Button
                      variant="secondary"
                      label={removeLabel(friend)}
                      accessibilityLabel={itemAction(removeLabel(friend), row)}
                      disabled={busy}
                      onPress={() => (friend.state === 'accepted' ? setRemoving(friend) : remove(friend))}
                    />
                    <TextButton
                      tone="ink"
                      label={tSocial('social.friends.block')}
                      accessibilityLabel={itemAction(tSocial('social.friends.block'), row)}
                      disabled={busy}
                      onPress={() => setBlocking(friend)}
                    />
                    {refusalAt(id)}
                  </Entry>
                );
              })}
            </List>
            <List plain>
              <ListRow title={tSocial('social.request.title')} onPress={() => router.push(FRIEND_REQUEST_HREF)} />
            </List>
          </Card>
          <Card title={tSocial('social.code.title')}>
            <AppText color="muted">{tSocial('social.code.hint')}</AppText>
            {data.code ? (
              <>
                {/* Read one character at a time, never as a word. */}
                <AppText selectable size={20} weight="700" accessibilityLabel={Array.from(data.code).join(' ')}>
                  {data.code}
                </AppText>
                {/* The share sheet also offers copying. */}
                <Button
                  variant="secondary"
                  icon="share"
                  label={t('invite.share')}
                  accessibilityLabel={itemAction(t('invite.share'), tSocial('social.code.title'))}
                  onPress={() => void Share.share({ message: data.code ?? '' }).catch(() => undefined)}
                />
                <TextButton label={tSocial('social.code.rotate')} disabled={busy} onPress={() => setRotating(true)} />
              </>
            ) : (
              <Button
                variant="secondary"
                label={tSocial('social.code.show')}
                disabled={busy}
                onPress={() => {
                  press('code');
                  after(run('social_get_friend_code', {}, (opts) => socialData.getFriendCode(opts)));
                }}
              />
            )}
            {refusalAt('code')}
          </Card>
          {data.blocked.length > 0 ? (
            <Card title={tSocial('social.blocked.heading')}>
              <List plain>
                {data.blocked.map((entry, index) => {
                  const n = String(index + 1);
                  const input = { blockId: entry.blockId };
                  return (
                    <Entry key={entry.blockId}>
                      <AppText>{tSocial('social.blocked.item', { n })}</AppText>
                      <Button
                        variant="secondary"
                        label={tSocial('social.blocked.unblock')}
                        accessibilityLabel={tSocial('social.blocked.unblockName', { n })}
                        disabled={busy}
                        onPress={() => {
                          press(entry.blockId);
                          after(run('social_unblock', input, (opts) => socialData.unblock(input, opts)));
                        }}
                      />
                      {refusalAt(entry.blockId)}
                    </Entry>
                  );
                })}
              </List>
            </Card>
          ) : null}
          <Card title={tSocial('social.group.heading')}>
            {data.groups.length === 0 ? <AppText color="muted">{tSocial('social.group.empty')}</AppText> : null}
            <List plain>
              {data.groups.map((group, index) => {
                const input = { groupId: group.groupId };
                const row = groupNames[index] ?? group.name;
                if (group.state === 'member') {
                  return (
                    <View key={group.groupId}>
                      <ListRow
                        title={group.name}
                        subtitle={tSocial(group.role === 'owner' ? 'social.group.owner' : 'social.group.member')}
                        onPress={() => router.push(groupHref(group.groupId))}
                      />
                      {refusalAt(group.groupId)}
                    </View>
                  );
                }
                return (
                  <Entry key={group.groupId}>
                    <AppText accessibilityRole="header" weight="600">
                      {group.name}
                    </AppText>
                    <AppText color="muted">{tSocial('social.group.invited')}</AppText>
                    <Button
                      variant="secondary"
                      label={tSocial('social.group.join')}
                      accessibilityLabel={itemAction(tSocial('social.group.join'), row)}
                      disabled={busy}
                      onPress={() => {
                        press(group.groupId);
                        after(run('social_join_group', input, (opts) => socialData.joinGroup(input, opts)));
                      }}
                    />
                    <Button
                      variant="secondary"
                      label={tSocial('social.group.decline')}
                      accessibilityLabel={itemAction(tSocial('social.group.decline'), row)}
                      disabled={busy}
                      onPress={() => {
                        press(group.groupId);
                        after(run('social_leave_group', input, (opts) => socialData.leaveGroup(input, opts)));
                      }}
                    />
                    {refusalAt(group.groupId)}
                  </Entry>
                );
              })}
            </List>
            <TextField
              ref={fieldRef('group')}
              label={tSocial('social.group.name')}
              value={groupName}
              onChangeText={setGroupName}
              returnKeyType="done"
              onSubmitEditing={createGroup}
              {...(groupError ? { errorText: groupError } : {})}
            />
            <Button variant="secondary" label={tSocial('social.group.create')} disabled={busy} onPress={createGroup} />
            {refusalAt('create')}
          </Card>
        </>
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        title={tSocial('social.friends.removeConfirm')}
        confirmLabel={tSocial('social.friends.remove')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setRemoving(null);
          if (removing) remove(removing);
        }}
        onCancel={() => setRemoving(null)}
      />
      <ConfirmDialog
        open={blocking !== null}
        title={tSocial('social.friends.blockConfirm')}
        confirmLabel={tSocial('social.friends.block')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setBlocking(null);
          if (blocking) block(blocking);
        }}
        onCancel={() => setBlocking(null)}
      />
      <ConfirmDialog
        open={rotating}
        title={tSocial('social.code.rotateConfirm')}
        confirmLabel={tSocial('social.code.rotate')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setRotating(false);
          rotate();
        }}
        onCancel={() => setRotating(false)}
      />
    </Screen>
  );
}
