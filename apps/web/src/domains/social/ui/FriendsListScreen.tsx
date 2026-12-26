// Friends and support groups (Task 406, RT-90): the person's code, requests, friends and groups. A friend's name shows
// only when the database returns it (the friend chose to share it).
import { useCallback, useState, type ReactElement } from 'react';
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
  TextField,
  useLoad,
} from '../../../ui-kit/index.ts';
import { Title, useSocialCommand } from './shared.tsx';

export interface FriendsListScreenProps {
  data: SocialData;
  accountId: AccountId;
  requestHref: string;
  groupHref(groupId: string): string;
}

export function FriendsListScreen({ data, accountId, requestHref, groupHref }: FriendsListScreenProps): ReactElement {
  const [overview, reload] = useLoad(useCallback(() => data.overview(), [data]));
  const { run, busy, failure } = useSocialCommand(accountId);
  const [shareOnAccept, setShareOnAccept] = useState<ReadonlySet<string>>(new Set());
  const [removing, setRemoving] = useState<Friendship | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupError, setGroupError] = useState<string | undefined>(undefined);
  const after = (done: Promise<boolean>) => void done.then((ok) => ok && reload());
  const nameOf = (friend: Friendship) => friend.name ?? tSocial('social.friends.unnamed');

  const remove = (friend: Friendship) => {
    const input = { friendshipId: friend.friendshipId };
    after(run('social_remove_friend', input, (opts) => data.removeFriend(input, opts)));
  };
  const createGroup = () => {
    const name = groupName.trim();
    if (name === '' || name.length > GROUP_NAME_MAX) {
      setGroupError(tSocial(name === '' ? 'social.group.nameRequired' : 'social.group.nameTooLong'));
      return;
    }
    setGroupError(undefined);
    void run('social_create_group', { name }, (opts) => data.createGroup({ name }, opts)).then((ok) => {
      if (!ok) return;
      setGroupName('');
      reload();
    });
  };

  return (
    <div className="screen social">
      <Title>{tSocial('social.friends.title')}</Title>
      <p>{tSocial('social.friends.privacy')}</p>
      {failure ? <p role="alert">{failure}</p> : null}
      {overview.status === 'loading' ? <LoadingState rows={3} /> : null}
      {overview.status === 'error' ? <ReadError text={readFailureText(overview.error)} onRetry={reload} /> : null}
      {overview.status === 'ready' ? (
        <>
          <section aria-labelledby="social-friends">
            <h2 id="social-friends">{tSocial('social.friends.heading')}</h2>
            {overview.value.friends.length === 0 ? <EmptyState text={tSocial('social.friends.empty')} /> : null}
            <ul className="social__list">
              {overview.value.friends.map((friend) => {
                const id = friend.friendshipId;
                const incoming = friend.state === 'pending' && !friend.requestedByMe;
                return (
                  <li key={id} className="social__item">
                    <h3>
                      {friend.state === 'accepted'
                        ? nameOf(friend)
                        : tSocial(incoming ? 'social.friends.incoming' : 'social.friends.outgoing')}
                    </h3>
                    {incoming ? (
                      <Checkbox
                        label={tSocial('social.friends.shareName')}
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
                        checked={friend.visibility === 'name'}
                        locked={busy}
                        onChange={(on) => {
                          const input = { friendshipId: id, visibility: on ? ('name' as const) : ('none' as const) };
                          after(
                            run('social_set_friend_visibility', input, (opts) => data.setFriendVisibility(input, opts)),
                          );
                        }}
                      />
                    ) : null}
                    <div className="social__actions">
                      {incoming ? (
                        <Button
                          variant="primary"
                          busy={busy}
                          onPress={() => {
                            const input = { friendshipId: id, shareName: shareOnAccept.has(id) };
                            after(run('social_accept_friend', input, (opts) => data.acceptFriend(input, opts)));
                          }}
                        >
                          {tSocial('social.friends.accept')}
                        </Button>
                      ) : null}
                      <Button
                        variant="secondary"
                        locked={busy}
                        onPress={() => (friend.state === 'accepted' ? setRemoving(friend) : remove(friend))}
                      >
                        {tSocial(
                          friend.state === 'accepted'
                            ? 'social.friends.remove'
                            : incoming
                              ? 'social.friends.decline'
                              : 'social.friends.cancel',
                        )}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <a className="btn btn--secondary" href={requestHref}>
              <span className="btn__label">{tSocial('social.request.title')}</span>
            </a>
          </section>
          <section aria-labelledby="social-code">
            <h2 id="social-code">{tSocial('social.code.title')}</h2>
            <p>{tSocial('social.code.hint')}</p>
            {overview.value.code ? (
              <p className="social__code">
                <code>{overview.value.code}</code>
              </p>
            ) : (
              <Button
                variant="secondary"
                busy={busy}
                onPress={() => after(run('social_get_friend_code', {}, (opts) => data.getFriendCode(opts)))}
              >
                {tSocial('social.code.show')}
              </Button>
            )}
          </section>
          <section aria-labelledby="social-groups">
            <h2 id="social-groups">{tSocial('social.group.heading')}</h2>
            {overview.value.groups.length === 0 ? <EmptyState text={tSocial('social.group.empty')} /> : null}
            <ul className="social__list">
              {overview.value.groups.map((group) => (
                <li key={group.groupId} className="social__item">
                  <h3>
                    {group.state === 'member' ? <a href={groupHref(group.groupId)}>{group.name}</a> : group.name}
                  </h3>
                  {group.state === 'invited' ? (
                    <>
                      <p>{tSocial('social.group.invited')}</p>
                      <div className="social__actions">
                        <Button
                          variant="primary"
                          busy={busy}
                          onPress={() => {
                            const input = { groupId: group.groupId };
                            after(run('social_join_group', input, (opts) => data.joinGroup(input, opts)));
                          }}
                        >
                          {tSocial('social.group.join')}
                        </Button>
                        <Button
                          variant="secondary"
                          locked={busy}
                          onPress={() => {
                            const input = { groupId: group.groupId };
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
                onChange={setGroupName}
                error={groupError}
              />
              <Button variant="secondary" type="submit" busy={busy}>
                {tSocial('social.group.create')}
              </Button>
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
    </div>
  );
}
