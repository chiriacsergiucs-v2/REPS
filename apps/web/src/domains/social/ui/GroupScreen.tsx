// One support group (Task 406, RT-92): its members, the owner's invitations of friends, and leaving. A group the person
// may not see reads exactly like one that does not exist.
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tSocial } from '@reps/i18n/social';
import type { SocialData } from '@reps/domain-social/data';
import type { AccountId, Uuid } from '@reps/shared/ids';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  ReadError,
  readFailureText,
  useFocusAfterRemoval,
  useLoad,
  ScreenTitle,
} from '../../../ui-kit/index.ts';
import { useSocialCommand } from './shared.tsx';

export interface GroupScreenProps {
  data: SocialData;
  accountId: AccountId;
  groupId: Uuid;
  backHref: string;
  /** Where a friend is added, offered to an owner who has none to invite. */
  requestHref: string;
  onLeft(): void;
}

export function GroupScreen(props: GroupScreenProps): ReactElement {
  const { data, accountId, groupId, backHref, requestHref, onLeft } = props;
  const [group, reload] = useLoad(useCallback(() => data.getGroup({ groupId }), [data, groupId]));
  const [friends, reloadFriends] = useLoad(useCallback(() => data.overview(), [data]));
  const { run, busy, running, failure } = useSocialCommand(accountId, () => {
    reload();
    reloadFriends();
  });
  const watchRemoval = useFocusAfterRemoval();
  const membersHeading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [invited, setInvited] = useState(false);
  const [removing, setRemoving] = useState<{ memberId: Uuid; invited: boolean } | null>(null);

  if (group.status === 'loading') {
    return (
      <div className="screen social">
        <ScreenTitle>{tSocial('social.group.heading')}</ScreenTitle>
        <LoadingState rows={3} />
      </div>
    );
  }
  if (group.status === 'error') {
    return (
      <div className="screen social">
        <ScreenTitle>{tSocial('social.group.heading')}</ScreenTitle>
        {group.error.kind === 'not_found' ? (
          <EmptyState text={tSocial('social.group.notFound')} />
        ) : (
          <ReadError text={readFailureText(group.error)} onRetry={reload} />
        )}
        <a className="link link--standalone" href={backHref}>
          {tSocial('social.back')}
        </a>
      </div>
    );
  }
  const { name, role, members } = group.value;
  const owner = role === 'owner';
  const accepted =
    friends.status === 'ready' ? friends.value.friends.filter((friend) => friend.state === 'accepted') : [];
  return (
    <div className="screen social">
      <ScreenTitle>{name}</ScreenTitle>
      {failure ? (
        <p role="alert" className="field__error">
          {failure}
        </p>
      ) : null}
      <p role="status">{invited ? tSocial('social.group.invitedDone') : ''}</p>
      <h2 ref={membersHeading} tabIndex={-1}>
        {tSocial('social.group.members')}
      </h2>
      <ul ref={list} className="social__list">
        {members.map((member, index) => (
          <li key={member.memberId ?? index} className="social__item" data-row={member.memberId}>
            {[
              member.isMe ? tSocial('social.group.me') : (member.name ?? tSocial('social.friends.unnamed')),
              tSocial(
                member.state === 'invited'
                  ? 'social.group.pending'
                  : member.role === 'owner'
                    ? 'social.group.owner'
                    : 'social.group.member',
              ),
            ].join(' · ')}
            {member.memberId && !member.isMe ? (
              <Button
                variant="text"
                busy={running('social_remove_group_member', { groupId, memberId: member.memberId })}
                locked={busy}
                onPress={() =>
                  member.memberId && setRemoving({ memberId: member.memberId, invited: member.state === 'invited' })
                }
              >
                {tSocial(member.state === 'invited' ? 'social.group.cancelInvite' : 'social.group.remove', {
                  name: member.name ?? tSocial('social.friends.unnamed'),
                })}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {owner && friends.status === 'loading' ? <LoadingState rows={1} /> : null}
      {owner && friends.status === 'error' ? (
        <ReadError text={readFailureText(friends.error)} onRetry={reloadFriends} />
      ) : null}
      {owner && friends.status === 'ready' && accepted.length === 0 ? (
        <>
          <p>{tSocial('social.group.noFriends')}</p>
          <a className="btn btn--secondary" href={requestHref}>
            <span className="btn__label">{tSocial('social.request.title')}</span>
          </a>
        </>
      ) : null}
      {owner && accepted.length > 0 ? (
        <div className="social__actions">
          {accepted.map((friend) => (
            <Button
              key={friend.friendshipId}
              variant="secondary"
              busy={running('social_invite_to_group', { groupId, friendshipId: friend.friendshipId })}
              locked={busy}
              onPress={() => {
                const input = { groupId, friendshipId: friend.friendshipId };
                setInvited(false);
                void run(
                  'social_invite_to_group',
                  input,
                  (opts) => data.inviteToGroup(input, opts),
                  (error) =>
                    error.kind === 'invalid' && error.code === 'already_member'
                      ? tSocial('social.group.already')
                      : null,
                ).then((ok) => {
                  if (!ok) return;
                  setInvited(true);
                  reload();
                });
              }}
            >
              {tSocial('social.group.invite', { name: friend.name ?? tSocial('social.friends.unnamed') })}
            </Button>
          ))}
        </div>
      ) : null}
      <Button
        variant="danger"
        busy={running('social_leave_group', { groupId })}
        locked={busy}
        onPress={() => setLeaving(true)}
      >
        {tSocial(owner ? 'social.group.delete' : 'social.group.leave')}
      </Button>
      <a className="link link--standalone" href={backHref}>
        {tSocial('social.back')}
      </a>
      <ConfirmDialog
        open={removing !== null}
        title={tSocial(removing?.invited ? 'social.group.cancelInviteConfirm' : 'social.group.removeConfirm')}
        confirmLabel={tSocial(removing?.invited ? 'social.group.cancelInviteAction' : 'social.group.removeAction')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          if (!removing) return;
          const input = { groupId, memberId: removing.memberId };
          setRemoving(null);
          setInvited(false);
          watchRemoval(
            list.current?.querySelector(`[data-row="${input.memberId}"]`) ?? null,
            () => membersHeading.current,
          );
          void run('social_remove_group_member', input, (opts) => data.removeGroupMember(input, opts)).then(
            (ok) => ok && reload(),
          );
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
          void run('social_leave_group', { groupId }, (opts) => data.leaveGroup({ groupId }, opts)).then(
            (ok) => ok && onLeft(),
          );
        }}
        onCancel={() => setLeaving(false)}
      />
    </div>
  );
}
