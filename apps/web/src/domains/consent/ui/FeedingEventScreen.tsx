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
} from '@reps/domain-consent';
import { newOperationId } from '@reps/backend';
import { formatDateTime } from '@reps/i18n';
import { tCircle } from '@reps/i18n/circle';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { Checkbox, EmptyState, LoadingState, TextField, useLoad } from '../../../ui-kit/index.ts';
import { RetryBlock, Title } from './parts.tsx';

export interface FeedingEventScreenProps {
  data: CircleData;
  accountId: AccountId;
  circleId: string;
  now: () => string;
}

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
      {circle?.isGuardian ? <Invite {...props} circle={circle} /> : null}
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
    const result = await data.logEvent(
      { circleId: circle.id, kind, occurredAt: now() as Instant },
      { operationId: newOperationId(), accountId },
    );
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
              <p>
                {tCircle(`circle.kind.${event.kind}`)} · {formatDateTime(event.occurredAt)}
              </p>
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

function Invite({ data, accountId, circle }: FeedingEventScreenProps & { circle: Circle }): ReactElement {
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
    const result = await data.inviteMember(
      { circleId: circle.id, role, permissions },
      { operationId: newOperationId(), accountId },
    );
    setBusy(false);
    if (!result.ok) return setFailed(tCircle(circleErrorKey(result.error)));
    setIssued(result.value);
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
