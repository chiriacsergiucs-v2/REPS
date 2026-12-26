// Care Circle, one profile (Task 391): log an event, see who recorded each one, and, for the guardian, invite a
// caregiver with permissions. What is offered follows the member's permissions; the database decides (F-003).
import { useCallback, useState, type FormEvent, type ReactElement } from 'react';
import {
  CIRCLE_KINDS,
  circleErrorKey,
  type Circle,
  type CircleData,
  type CircleKind,
  type CirclePermission,
  type CircleRoster,
} from '@reps/domain-consent';
import { hasPending, pendingKey, runWithPending } from '@reps/backend';
import { formatDateTime, t } from '@reps/i18n';
import { tCircle } from '@reps/i18n/circle';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { Checkbox, ConfirmDialog, EmptyState, LoadingState, TextField, useLoad } from '../../../ui-kit/index.ts';
import { RetryBlock, Title } from './parts.tsx';

export interface FeedingEventScreenProps {
  data: CircleData;
  accountId: AccountId;
  circleId: string;
  now: () => string;
  onLeft(): void;
}

// The time sent with a held operation id: a retry must send the same payload (ADR-010).
const heldTimes = new Map<string, Instant>();

export function FeedingEventScreen(props: FeedingEventScreenProps): ReactElement {
  const { data, circleId } = props;
  const [list, reload] = useLoad(useCallback(() => data.listCircles(), [data]));
  const index = list.status === 'ready' ? list.value.findIndex((c) => c.id === circleId) : -1;
  const circle = list.status === 'ready' ? list.value[index] : undefined;
  return (
    <div className="screen consent">
      <Title>{circle ? tCircle('circle.profile', { n: String(index + 1) }) : tCircle('circle.title')}</Title>
      {list.status === 'loading' ? <LoadingState rows={3} /> : null}
      {list.status === 'error' ? <RetryBlock onRetry={reload} error={list.error} /> : null}
      {list.status === 'ready' && !circle ? <EmptyState text={tCircle('circle.error.notFound')} /> : null}
      {circle ? <Events {...props} circle={circle} /> : null}
      {circle?.isGuardian ? <Guardian {...props} circle={circle} /> : null}
      {circle && !circle.isGuardian ? <Leave {...props} circle={circle} /> : null}
    </div>
  );
}

function Events({ data, accountId, circle, now }: FeedingEventScreenProps & { circle: Circle }): ReactElement {
  const { profileId } = circle;
  const [list, reload] = useLoad(
    useCallback(() => data.listEvents({ profileId, accountId }), [data, profileId, accountId]),
  );
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const log = async (kind: CircleKind) => {
    if (busy) return;
    setBusy(true);
    setFailed(null);
    setSaved(false);
    const key = pendingKey(accountId, 'feeding_log_event', circle.id, kind);
    const occurredAt = (hasPending(key) ? heldTimes.get(key) : undefined) ?? (now() as Instant);
    heldTimes.set(key, occurredAt);
    const input = { circleId: circle.id, kind, occurredAt };
    const result = await runWithPending(key, input, (operationId) => data.logEvent(input, { operationId, accountId }));
    setBusy(false);
    if (!result.ok) return setFailed(tCircle(circleErrorKey(result.error)));
    setSaved(true);
    reload();
  };

  return (
    <section className="consent__section">
      <p className="consent__meta">{tCircle('circle.myRole', { role: circle.myRole })}</p>
      <div className="consent__actions">
        {circle.permissions
          .filter((p) => p.canWrite)
          .map(({ category }) => (
            <button
              key={category}
              type="button"
              className="btn btn--primary"
              aria-disabled={busy || undefined}
              onClick={() => void log(category)}
            >
              <span className="btn__label">{tCircle(`circle.log.${category}`)}</span>
            </button>
          ))}
      </div>
      <p role="status">{saved ? tCircle('circle.saved') : ''}</p>
      {failed ? <p role="alert">{failed}</p> : null}
      <h2>{tCircle('circle.events')}</h2>
      {list.status === 'loading' ? <LoadingState rows={3} /> : null}
      {list.status === 'error' ? <RetryBlock onRetry={reload} error={list.error} /> : null}
      {list.status === 'ready' && list.value.length === 0 ? <EmptyState text={tCircle('circle.noEvents')} /> : null}
      {list.status === 'ready' && list.value.length > 0 ? (
        <ul className="consent__list">
          {list.value.map((event) => (
            <li key={event.id} className="consent__invitation">
              <p>{[tCircle(`circle.kind.${event.kind}`), formatDateTime(event.occurredAt)].join(' · ')}</p>
              <p className="consent__meta">
                {tCircle(event.recordedByMe ? 'circle.recordedByMe' : 'circle.recordedBy', {
                  role: event.recordedRole,
                })}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function Guardian(props: FeedingEventScreenProps & { circle: Circle }): ReactElement {
  const [version, setVersion] = useState(0);
  return (
    <>
      <Roster key={version} {...props} />
      <Invite {...props} onInvited={() => setVersion((v) => v + 1)} />
    </>
  );
}

type Ending = { role: string } & ({ memberId: Uuid } | { invitationId: Uuid });

function Roster({ data, accountId, circle }: FeedingEventScreenProps & { circle: Circle }): ReactElement {
  const circleId = circle.id;
  const [roster, reload] = useLoad(useCallback(() => data.roster({ circleId }), [data, circleId]));
  const [ending, setEnding] = useState<Ending | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const end = async (target: Ending) => {
    setEnding(null);
    if (busy) return;
    setBusy(true);
    setFailed(null);
    const id = 'memberId' in target ? target.memberId : target.invitationId;
    const result = await runWithPending(pendingKey(accountId, 'circle_end', id), { id }, (operationId) =>
      'memberId' in target
        ? data.removeMember({ circleId, memberId: target.memberId }, { operationId, accountId })
        : data.cancelInvitation({ invitationId: target.invitationId }, { operationId, accountId }),
    );
    setBusy(false);
    if (!result.ok) return setFailed(tCircle(circleErrorKey(result.error)));
    reload();
  };

  const rows = (value: CircleRoster) => [
    ...value.members.map((m) => ({ id: m.memberId, text: m.role, target: m as Ending })),
    ...value.invitations.map((i) => ({
      id: i.invitationId,
      text: tCircle('circle.members.invited', { role: i.role }),
      target: i as Ending,
    })),
  ];
  const invitation = ending !== null && 'invitationId' in ending;

  return (
    <section className="consent__section">
      <h2>{tCircle('circle.members')}</h2>
      {roster.status === 'loading' ? <LoadingState rows={2} /> : null}
      {roster.status === 'error' ? <RetryBlock onRetry={reload} error={roster.error} /> : null}
      {roster.status === 'ready' && rows(roster.value).length === 0 ? (
        <EmptyState text={tCircle('circle.members.empty')} />
      ) : null}
      {roster.status === 'ready' && rows(roster.value).length > 0 ? (
        <ul className="consent__list">
          {rows(roster.value).map((row) => (
            <li key={row.id} className="consent__invitation">
              <p>{row.text}</p>
              <button
                type="button"
                className="btn btn--secondary"
                aria-disabled={busy || undefined}
                onClick={() => setEnding(row.target)}
              >
                <span className="btn__label">
                  {tCircle('memberId' in row.target ? 'circle.members.remove' : 'circle.members.cancelInvite')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {failed ? <p role="alert">{failed}</p> : null}
      <ConfirmDialog
        open={ending !== null}
        title={
          ending
            ? tCircle(invitation ? 'circle.members.cancelInviteConfirm' : 'circle.members.removeConfirm', {
                role: ending.role,
              })
            : ''
        }
        confirmLabel={tCircle(invitation ? 'circle.members.cancelInvite' : 'circle.members.remove')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          if (ending) void end(ending);
        }}
        onCancel={() => setEnding(null)}
      />
    </section>
  );
}

function Leave({ data, accountId, circle, onLeft }: FeedingEventScreenProps & { circle: Circle }): ReactElement {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const leave = async () => {
    setAsking(false);
    if (busy) return;
    setBusy(true);
    setFailed(null);
    const input = { circleId: circle.id };
    const result = await runWithPending(
      pendingKey(accountId, 'consent_leave_circle', circle.id),
      input,
      (operationId) => data.leaveCircle(input, { operationId, accountId }),
    );
    setBusy(false);
    if (!result.ok) return setFailed(tCircle(circleErrorKey(result.error)));
    onLeft();
  };

  return (
    <section className="consent__section">
      {failed ? <p role="alert">{failed}</p> : null}
      <button
        type="button"
        className="btn btn--secondary"
        aria-disabled={busy || undefined}
        onClick={() => setAsking(true)}
      >
        <span className="btn__label">{tCircle('circle.leave')}</span>
      </button>
      <ConfirmDialog
        open={asking}
        title={tCircle('circle.leaveConfirm')}
        confirmLabel={tCircle('circle.leave')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => void leave()}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}

function Invite({
  data,
  accountId,
  circle,
  onInvited,
}: FeedingEventScreenProps & { circle: Circle; onInvited(): void }): ReactElement {
  const [role, setRole] = useState('');
  const [picked, setPicked] = useState<Partial<Record<CircleKind, 'read' | 'write'>>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ code?: string } | null>(null);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const permissions: CirclePermission[] = CIRCLE_KINDS.flatMap((category) =>
      picked[category] ? [{ category, canWrite: picked[category] === 'write' }] : [],
    );
    setBusy(true);
    setFailed(null);
    setIssued(null);
    const input = { circleId: circle.id, role, permissions };
    const result = await runWithPending(
      pendingKey(accountId, 'consent_invite_member', circle.id),
      input,
      (operationId) => data.inviteMember(input, { operationId, accountId }),
    );
    setBusy(false);
    if (!result.ok) return setFailed(tCircle(circleErrorKey(result.error)));
    setIssued(result.value);
    onInvited();
  };

  return (
    <form className="consent__form" onSubmit={(e) => void send(e)}>
      <h2>{tCircle('circle.invite')}</h2>
      <TextField label={tCircle('circle.role')} value={role} onChange={setRole} maxLength={64} />
      {CIRCLE_KINDS.map((kind) => {
        const name = tCircle(`circle.kind.${kind}`);
        return (
          <div key={kind} className="consent__choices">
            <Checkbox
              label={tCircle('circle.invite.read', { kind: name })}
              checked={picked[kind] !== undefined}
              onChange={(on) => setPicked((p) => ({ ...p, [kind]: on ? 'read' : undefined }))}
            />
            <Checkbox
              label={tCircle('circle.invite.write', { kind: name })}
              checked={picked[kind] === 'write'}
              onChange={(on) => setPicked((p) => ({ ...p, [kind]: on ? 'write' : 'read' }))}
            />
          </div>
        );
      })}
      {failed ? <p role="alert">{failed}</p> : null}
      {issued ? (
        <p role="status">
          {issued.code ? `${tCircle('circle.invite.code')} ${issued.code}` : tCircle('circle.invite.again')}
        </p>
      ) : null}
      <button type="submit" className="btn btn--secondary" aria-disabled={busy || undefined}>
        <span className="btn__label">{tCircle('circle.invite.action')}</span>
      </button>
    </form>
  );
}
