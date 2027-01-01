// Friends and support groups (Task 406, RT-90): the person's code, requests, friends and groups. A friend's name shows
// only when the database returns it (the friend chose to share it).
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tSocial } from '@reps/i18n/social';
import type { SocialData } from '@reps/domain-social/data';
import { GROUP_NAME_MAX, type Friendship } from '@reps/domain-social/model';
import type { AccountId } from '@reps/shared/ids';
import {
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  ReadError,
  readFailureText,
  repeatedNames,
  TextField,
  useFocusAfterRemoval,
  useFocusWhenLost,
  useLoad,
  ScreenTitle,
} from '../../../ui-kit/index.ts';
import { useSocialCommand } from './shared.tsx';

export interface FriendsListScreenProps {
  data: SocialData;
  accountId: AccountId;
  requestHref: string;
  groupHref(groupId: string): string;
}

export function FriendsListScreen({ data, accountId, requestHref, groupHref }: FriendsListScreenProps): ReactElement {
  const [overview, reload] = useLoad(useCallback(() => data.overview(), [data]));
  const { run, busy, running, failure } = useSocialCommand(accountId, reload);
  const watchRemoval = useFocusAfterRemoval();
  const [shareOnAccept, setShareOnAccept] = useState<ReadonlySet<string>>(new Set());
  const [removing, setRemoving] = useState<Friendship | null>(null);
  const [blocking, setBlocking] = useState<Friendship | null>(null);
  const [rotating, setRotating] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupError, setGroupError] = useState<string | undefined>(undefined);
  const groupField = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  // Where the last command was pressed (a row id or a section), so its refusal shows beside that control.
  const [pressed, setPressed] = useState('');
  const press = (at: string) => {
    if (!busy) setPressed(at);
  };
  // Accept, join and show code remove the pressed button once the reload answers: focus goes to what took its place.
  const [landing, setLanding] = useState<{ kind: 'accept' | 'join' | 'code'; id: string } | null>(null);
  const codeLine = useRef<HTMLParagraphElement>(null);
  const landed =
    landing === null || overview.status !== 'ready'
      ? null
      : landing.kind === 'code'
        ? Boolean(overview.value.code)
        : landing.kind === 'accept'
          ? overview.value.friends.some((f) => f.friendshipId === landing.id && f.state === 'accepted')
          : overview.value.groups.some((g) => g.groupId === landing.id && g.state === 'member');
  useFocusWhenLost(landed, () => {
    if (!landed) return null;
    if (landing?.kind === 'code') return codeLine.current;
    if (landing?.kind === 'join') return document.getElementById('social-groups');
    return document.querySelector<HTMLElement>(`[data-row="${landing?.id}"] h3`);
  });
  const after = (done: Promise<boolean>) => void done.then((ok) => ok && reload());
  const nameOf = (friend: Friendship) => friend.name ?? tSocial('social.friends.unnamed');

  // The row leaves with the control that was pressed: focus goes to a neighbour, else to the section's heading.
  const watch = (row: string, heading: string) =>
    watchRemoval(document.querySelector(`[data-row="${row}"]`), () => document.getElementById(heading));
  const remove = (friend: Friendship) => {
    press(friend.friendshipId);
    watch(friend.friendshipId, 'social-friends');
    const input = { friendshipId: friend.friendshipId };
    after(run('social_remove_friend', input, (opts) => data.removeFriend(input, opts)));
  };
  const block = (friend: Friendship) => {
    press(friend.friendshipId);
    watch(friend.friendshipId, 'social-friends');
    const input = { friendshipId: friend.friendshipId };
    after(run('social_block_friend', input, (opts) => data.blockFriend(input, opts)));
  };
  const createGroup = () => {
    const name = groupName.trim();
    if (name === '' || name.length > GROUP_NAME_MAX) {
      setGroupError(tSocial(name === '' ? 'social.group.nameRequired' : 'social.group.nameTooLong'));
      groupField.current?.focus();
      return;
    }
    setGroupError(undefined);
    press('create');
    void run(
      'social_create_group',
      { name },
      (opts) => data.createGroup({ name }, opts),
      (error) => (error.kind === 'invalid' && error.code === 'too_many' ? tSocial('social.group.full') : null),
    ).then((ok) => {
      if (!ok) return groupField.current?.focus();
      setGroupName('');
      reload();
    });
  };

  const friends = overview.status === 'ready' ? overview.value.friends : [];
  const invitedGroups = overview.status === 'ready' ? overview.value.groups.filter((g) => g.state === 'invited') : [];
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
  const rowsOf = (list: Friendship[], label: (friend: Friendship) => string) =>
    repeatedNames(list.map((f) => ({ id: f.friendshipId, label: label(f), row: headingOf(f) })));
  const shareNames = rowsOf(
    friends.filter((f) => f.state === 'accepted' || incomingOf(f)),
    () => tSocial('social.friends.shareName'),
  );
  const acceptNames = rowsOf(friends.filter(incomingOf), () => tSocial('social.friends.accept'));
  const removeNames = rowsOf(friends, removeLabel);
  const blockNames = rowsOf(friends, () => tSocial('social.friends.block'));
  const groupNames = (label: string) =>
    repeatedNames(invitedGroups.map((g) => ({ id: g.groupId, label, row: g.name })));
  const joinNames = groupNames(tSocial('social.group.join'));
  const declineNames = groupNames(tSocial('social.group.decline'));
  const named = (names: ReadonlyMap<string, string>, id: string) => {
    const accessibleName = names.get(id);
    return accessibleName ? { accessibleName } : {};
  };

  const anchors =
    overview.status === 'ready'
      ? [
          'code',
          'create',
          ...overview.value.friends.map((f) => f.friendshipId),
          ...overview.value.blocked.map((b) => b.blockId),
          ...overview.value.groups.map((g) => g.groupId),
        ]
      : [];
  const refusalAt = (at: string) =>
    failure && pressed === at ? (
      <p role="alert" className="field__error">
        {failure}
      </p>
    ) : null;

  return (
    <div className="screen social">
      <ScreenTitle>{tSocial('social.friends.title')}</ScreenTitle>
      <p>{tSocial('social.friends.privacy')}</p>
      {/* The pressed row may be gone after a reload: its refusal then shows here. */}
      {failure && !anchors.some((at) => at === pressed) ? (
        <p role="alert" className="field__error">
          {failure}
        </p>
      ) : null}
      {overview.status === 'loading' ? <LoadingState rows={3} /> : null}
      {overview.status === 'error' ? <ReadError text={readFailureText(overview.error)} onRetry={reload} /> : null}
      {overview.status === 'ready' ? (
        <>
          <section className="card" aria-labelledby="social-friends">
            <h2 id="social-friends" tabIndex={-1}>
              {tSocial('social.friends.heading')}
            </h2>
            {overview.value.friends.length === 0 ? <EmptyState text={tSocial('social.friends.empty')} /> : null}
            <ul className="social__list">
              {overview.value.friends.map((friend) => {
                const id = friend.friendshipId;
                const incoming = incomingOf(friend);
                return (
                  <li key={id} className="social__item" data-row={id}>
                    <h3 tabIndex={-1}>{headingOf(friend)}</h3>
                    {incoming && friend.name ? <p>{friend.name}</p> : null}
                    {incoming ? (
                      <Checkbox
                        label={tSocial('social.friends.shareName')}
                        {...named(shareNames, id)}
                        checked={shareOnAccept.has(id)}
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
                        {...named(shareNames, id)}
                        checked={friend.visibility === 'name'}
                        locked={busy}
                        onChange={(on) => {
                          const input = { friendshipId: id, visibility: on ? ('name' as const) : ('none' as const) };
                          press(id);
                          after(
                            run('social_set_friend_visibility', input, (opts) => data.setFriendVisibility(input, opts)),
                          );
                        }}
                      />
                    ) : null}
                    <div className="btn-group">
                      {incoming ? (
                        <Button
                          variant="secondary"
                          busy={running('social_accept_friend', {
                            friendshipId: id,
                            shareName: shareOnAccept.has(id),
                          })}
                          locked={busy}
                          {...named(acceptNames, id)}
                          onPress={() => {
                            const input = { friendshipId: id, shareName: shareOnAccept.has(id) };
                            press(id);
                            setLanding({ kind: 'accept', id });
                            after(run('social_accept_friend', input, (opts) => data.acceptFriend(input, opts)));
                          }}
                        >
                          {tSocial('social.friends.accept')}
                        </Button>
                      ) : null}
                      <Button
                        variant="secondary"
                        busy={running('social_remove_friend', { friendshipId: id })}
                        locked={busy}
                        {...named(removeNames, id)}
                        onPress={() => (friend.state === 'accepted' ? setRemoving(friend) : remove(friend))}
                      >
                        {removeLabel(friend)}
                      </Button>
                      <Button
                        variant="text"
                        busy={running('social_block_friend', { friendshipId: id })}
                        locked={busy}
                        {...named(blockNames, id)}
                        onPress={() => setBlocking(friend)}
                      >
                        {tSocial('social.friends.block')}
                      </Button>
                    </div>
                    {refusalAt(id)}
                  </li>
                );
              })}
            </ul>
            <a className="btn btn--secondary" href={requestHref}>
              <span className="btn__label">{tSocial('social.request.title')}</span>
            </a>
          </section>
          <section className="card" aria-labelledby="social-code">
            <h2 id="social-code">{tSocial('social.code.title')}</h2>
            <p>{tSocial('social.code.hint')}</p>
            {overview.value.code ? (
              <>
                <p ref={codeLine} className="social__code" tabIndex={-1}>
                  <code>{overview.value.code}</code>
                </p>
                <Button
                  variant="text"
                  busy={running('social_rotate_friend_code', {})}
                  locked={busy}
                  onPress={() => setRotating(true)}
                >
                  {tSocial('social.code.rotate')}
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                busy={running('social_get_friend_code', {})}
                locked={busy}
                onPress={() => {
                  press('code');
                  setLanding({ kind: 'code', id: '' });
                  after(run('social_get_friend_code', {}, (opts) => data.getFriendCode(opts)));
                }}
              >
                {tSocial('social.code.show')}
              </Button>
            )}
            {refusalAt('code')}
          </section>
          {overview.value.blocked.length > 0 ? (
            <section className="card" aria-labelledby="social-blocked">
              <h2 id="social-blocked" tabIndex={-1}>
                {tSocial('social.blocked.heading')}
              </h2>
              <ul className="social__list">
                {overview.value.blocked.map((entry, index) => {
                  const n = String(index + 1);
                  const input = { blockId: entry.blockId };
                  return (
                    <li key={entry.blockId} className="social__item" data-row={entry.blockId}>
                      <p>{tSocial('social.blocked.item', { n })}</p>
                      <Button
                        variant="secondary"
                        busy={running('social_unblock', input)}
                        locked={busy}
                        accessibleName={tSocial('social.blocked.unblockName', { n })}
                        onPress={() => {
                          press(entry.blockId);
                          watch(entry.blockId, 'social-blocked');
                          after(run('social_unblock', input, (opts) => data.unblock(input, opts)));
                        }}
                      >
                        {tSocial('social.blocked.unblock')}
                      </Button>
                      {refusalAt(entry.blockId)}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
          <section className="card" aria-labelledby="social-groups">
            <h2 id="social-groups" tabIndex={-1}>
              {tSocial('social.group.heading')}
            </h2>
            {overview.value.groups.length === 0 ? <EmptyState text={tSocial('social.group.empty')} /> : null}
            <ul className="social__list">
              {overview.value.groups.map((group) => (
                <li key={group.groupId} className="social__item" data-row={group.groupId}>
                  <h3>
                    {group.state === 'member' ? (
                      <a className="link link--standalone" href={groupHref(group.groupId)}>
                        {group.name}
                      </a>
                    ) : (
                      group.name
                    )}
                  </h3>
                  {group.state === 'invited' ? (
                    <>
                      <p>{tSocial('social.group.invited')}</p>
                      <div className="btn-group">
                        <Button
                          variant="secondary"
                          busy={running('social_join_group', { groupId: group.groupId })}
                          locked={busy}
                          {...named(joinNames, group.groupId)}
                          onPress={() => {
                            const input = { groupId: group.groupId };
                            press(group.groupId);
                            setLanding({ kind: 'join', id: group.groupId });
                            after(run('social_join_group', input, (opts) => data.joinGroup(input, opts)));
                          }}
                        >
                          {tSocial('social.group.join')}
                        </Button>
                        <Button
                          variant="secondary"
                          busy={running('social_leave_group', { groupId: group.groupId })}
                          locked={busy}
                          {...named(declineNames, group.groupId)}
                          onPress={() => {
                            const input = { groupId: group.groupId };
                            press(group.groupId);
                            watch(group.groupId, 'social-groups');
                            after(run('social_leave_group', input, (opts) => data.leaveGroup(input, opts)));
                          }}
                        >
                          {tSocial('social.group.decline')}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p>{tSocial(group.role === 'owner' ? 'social.group.owner' : 'social.group.member')}</p>
                  )}
                  {refusalAt(group.groupId)}
                </li>
              ))}
            </ul>
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                createGroup();
              }}
            >
              <TextField
                label={tSocial('social.group.name')}
                value={groupName}
                inputRef={groupField}
                onChange={setGroupName}
                {...(groupError ? { error: groupError } : {})}
              />
              <Button
                variant="secondary"
                type="submit"
                busy={running('social_create_group', { name: groupName.trim() })}
                locked={busy}
              >
                {tSocial('social.group.create')}
              </Button>
              {refusalAt('create')}
            </form>
          </section>
        </>
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        title={tSocial('social.friends.removeConfirm')}
        confirmLabel={tSocial('social.friends.remove')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          if (removing) remove(removing);
          setRemoving(null);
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
          if (blocking) block(blocking);
          setBlocking(null);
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
          press('code');
          after(run('social_rotate_friend_code', {}, (opts) => data.rotateFriendCode(opts)));
        }}
        onCancel={() => setRotating(false)}
      />
    </div>
  );
}
