// Care Circle, one profile (Task 391): log an event, see who recorded each one, and, for the guardian, invite a
// caregiver with permissions. What is offered follows the member's permissions; the database decides (F-003).
import { useCallback, useRef, useState, type FormEvent, type ReactElement } from 'react';
import {
  CIRCLE_EVENTS_MAX,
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
import {
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  repeatedNames,
  TextField,
  useFocusAfterRemoval,
  useFocusRefusal,
  useLoad,
  ScreenTitle,
} from '../../../ui-kit/index.ts';
import { RetryBlock } from './parts.tsx';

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
      <ScreenTitle>
        {circle ? tCircle('circle.profile', { n: String(index + 1) }) : tCircle('circle.title')}
      </ScreenTitle>
      {list.status === 'loading' ? <LoadingState rows={3} /> : null}
      {list.status === 'error' ? <RetryBlock onRetry={reload} error={list.error} /> : null}
      {list.status === 'ready' && !circle ? <EmptyState text={tCircle('circle.error.notFound')} /> : null}
      {circle ? <Events {...props} circle={circle} /> : null}
      {circle?.isGuardian ? <Guardian {...props} circle={circle} /> : null}
      {circle?.isGuardian ? <DeleteCircle {...props} circle={circle} /> : null}
      {circle && !circle.isGuardian ? <Leave {...props} circle={circle} /> : null}
    </div>
  );
}

function Events({ data, accountId, circle, now }: FeedingEventScreenProps & { circle: Circle }): ReactElement {
  const { profileId } = circle;
  const [list, reload] = useLoad(
    useCallback(() => data.listEvents({ profileId, accountId }), [data, profileId, accountId]),
  );
  const [busy, setBusy] = useState<CircleKind | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [deleting, setDeleting] = useState<Uuid | null>(null);
  const watchRemoval = useFocusAfterRemoval();
  const heading = useRef<HTMLHeadingElement>(null);

  const log = async (kind: CircleKind) => {
    if (busy) return;
    setBusy(kind);
    setFailed(null);
    setSaved(false);
    const key = pendingKey(accountId, 'feeding_log_event', circle.id, kind);
    const occurredAt = (hasPending(key) ? heldTimes.get(key) : undefined) ?? (now() as Instant);
    heldTimes.set(key, occurredAt);
    const input = { circleId: circle.id, kind, occurredAt };
    const result = await runWithPending(key, input, (operationId) => data.logEvent(input, { operationId, accountId }));
    setBusy(null);
    if (!result.ok) return setFailed(tCircle(circleErrorKey(result.error)));
    setSaved(true);
    reload();
  };

  const remove = async (eventId: Uuid) => {
    setDeleting(null);
    setFailed(null);
    setSaved(false);
    watchRemoval(document.querySelector(`[data-row="${eventId}"]`), () => heading.current);
    const input = { eventId };
    const result = await runWithPending(pendingKey(accountId, 'consent_delete_event', eventId), input, (operationId) =>
      data.deleteEvent(input, { operationId, accountId }),
    );
    if (!result.ok) return setFailed(tCircle(circleErrorKey(result.error)));
    reload();
  };

  return (
    <section className="consent__section">
      <p className="consent__meta">{tCircle('circle.myRole', { role: circle.myRole })}</p>
      <div className="consent__actions">
        {circle.permissions
          .filter((p) => p.canWrite)
          .map(({ category }) => (
            <Button
              key={category}
              variant="primary"
              busy={busy === category}
              locked={busy !== null}
              onPress={() => void log(category)}
            >
              {tCircle(`circle.log.${category}`)}
            </Button>
          ))}
      </div>
      <p role="status">{saved ? tCircle('circle.saved') : ''}</p>
      {failed ? (
        <p role="alert" className="field__error">
          {failed}
        </p>
      ) : null}
      <h2 ref={heading} tabIndex={-1}>
        {tCircle('circle.events')}
      </h2>
      {list.status === 'loading' ? <LoadingState rows={3} /> : null}
      {list.status === 'error' ? <RetryBlock onRetry={reload} error={list.error} /> : null}
      {list.status === 'ready' && list.value.length === 0 ? <EmptyState text={tCircle('circle.noEvents')} /> : null}
      {list.status === 'ready' && list.value.length >= CIRCLE_EVENTS_MAX ? (
        <p className="consent__meta">{tCircle('circle.eventsCapped', { n: String(CIRCLE_EVENTS_MAX) })}</p>
      ) : null}
      {list.status === 'ready' && list.value.length > 0 ? (
        <ul className="consent__list consent__pending">
          {list.value.map((event) => (
            <li key={event.id} className="consent__invitation" data-row={event.id}>
              <p>{[tCircle(`circle.kind.${event.kind}`), formatDateTime(event.occurredAt)].join(' · ')}</p>
              <p className="consent__meta">
                {tCircle(event.recordedByMe ? 'circle.recordedByMe' : 'circle.recordedBy', {
                  role: event.recordedRole,
                })}
              </p>
              {circle.isGuardian ? (
                <Button
                  variant="text"
                  accessibleName={tCircle('circle.event.deleteName', {
                    kind: tCircle(`circle.kind.${event.kind}`),
                    when: formatDateTime(event.occurredAt),
                  })}
                  onPress={() => setDeleting(event.id)}
                >
                  {tCircle('circle.event.delete')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        title={tCircle('circle.event.deleteConfirm')}
        confirmLabel={tCircle('circle.event.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          if (deleting) void remove(deleting);
        }}
        onCancel={() => setDeleting(null)}
      />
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
  const [busy, setBusy] = useState<string | null>(null);
  const watchRemoval = useFocusAfterRemoval();
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const end = async (target: Ending) => {
    setEnding(null);
    if (busy) return;
    const id = 'memberId' in target ? target.memberId : target.invitationId;
    setBusy(id);
    setFailed(null);
    watchRemoval(list.current?.querySelector(`[data-row="${id}"]`) ?? null, () => heading.current);
    const result = await runWithPending(pendingKey(accountId, 'circle_end', id), { id }, (operationId) =>
      'memberId' in target
        ? data.removeMember({ circleId, memberId: target.memberId }, { operationId, accountId })
        : data.cancelInvitation({ invitationId: target.invitationId }, { operationId, accountId }),
    );
    setBusy(null);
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
  const actionOf = (target: Ending) =>
    tCircle('memberId' in target ? 'circle.members.remove' : 'circle.members.cancelInvite');
  const shown = roster.status === 'ready' ? rows(roster.value) : [];
  const names = repeatedNames(shown.map((r) => ({ id: r.id, label: actionOf(r.target), row: r.target.role })));

  return (
    <section className="consent__section">
      <h2 ref={heading} tabIndex={-1}>
        {tCircle('circle.members')}
      </h2>
      {roster.status === 'loading' ? <LoadingState rows={2} /> : null}
      {roster.status === 'error' && roster.error.kind === 'not_found' ? (
        <EmptyState text={tCircle('circle.error.notFound')} />
      ) : roster.status === 'error' ? (
        <RetryBlock onRetry={reload} error={roster.error} />
      ) : null}
      {roster.status === 'ready' && shown.length === 0 ? <EmptyState text={tCircle('circle.members.empty')} /> : null}
      {shown.length > 0 ? (
        <ul ref={list} className="consent__list consent__pending">
          {shown.map((row) => {
            const accessibleName = names.get(row.id);
            return (
              <li key={row.id} className="consent__invitation" data-row={row.id}>
                <p>{row.text}</p>
                <Button
                  variant="secondary"
                  busy={busy === row.id}
                  locked={busy !== null}
                  {...(accessibleName ? { accessibleName } : {})}
                  onPress={() => setEnding(row.target)}
                >
                  {actionOf(row.target)}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {failed ? (
        <p role="alert" className="field__error">
          {failed}
        </p>
      ) : null}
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
      {failed ? (
        <p role="alert" className="field__error">
          {failed}
        </p>
      ) : null}
      <Button variant="secondary" busy={busy} onPress={() => setAsking(true)}>
        {tCircle('circle.leave')}
      </Button>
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
  const [failed, setFailed] = useState<{ text: string; onRole: boolean } | null>(null);
  const [form, refused] = useFocusRefusal<HTMLFormElement>();
  const [issued, setIssued] = useState<{ code?: string } | null>(null);
  const [copied, setCopied] = useState('');

  const copy = async (code: string) => {
    setCopied('');
    try {
      await navigator.clipboard.writeText(code);
      setCopied(t('invite.copied'));
    } catch {
      // The code stays on screen to be selected by hand.
    }
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const permissions: CirclePermission[] = CIRCLE_KINDS.flatMap((category) =>
      picked[category] ? [{ category, canWrite: picked[category] === 'write' }] : [],
    );
    setBusy(true);
    setFailed(null);
    setIssued(null);
    setCopied('');
    const input = { circleId: circle.id, role, permissions };
    const result = await runWithPending(
      pendingKey(accountId, 'consent_invite_member', circle.id),
      input,
      (operationId) => data.inviteMember(input, { operationId, accountId }),
    );
    setBusy(false);
    if (!result.ok) {
      const error: { kind: string; field?: string } = result.error;
      const onRole = error.kind === 'invalid' && error.field === 'role';
      setFailed({ onRole, text: tCircle(circleErrorKey(error)) });
      if (onRole) refused();
      return;
    }
    setIssued(result.value);
    onInvited();
  };

  return (
    <form ref={form} className="consent__form" onSubmit={(e) => void send(e)}>
      <h2>{tCircle('circle.invite')}</h2>
      <TextField
        label={tCircle('circle.role')}
        value={role}
        onChange={setRole}
        maxLength={64}
        {...(failed?.onRole ? { error: failed.text } : {})}
      />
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
      {failed && !failed.onRole ? (
        <p role="alert" className="field__error">
          {failed.text}
        </p>
      ) : null}
      <p aria-live="polite">
        {issued
          ? issued.code
            ? `${tCircle('circle.invite.code')} ${issued.code}`
            : tCircle('circle.invite.again')
          : ''}
      </p>
      {issued?.code ? (
        <Button variant="secondary" onPress={() => void copy(issued.code ?? '')}>
          {t('invite.copyCode')}
        </Button>
      ) : null}
      <p className="visually-hidden" aria-live="polite">
        {copied}
      </p>
      <Button variant="secondary" type="submit" busy={busy}>
        {tCircle('circle.invite.action')}
      </Button>
    </form>
  );
}

function DeleteCircle({ data, accountId, circle, onLeft }: FeedingEventScreenProps & { circle: Circle }): ReactElement {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const remove = async () => {
    setAsking(false);
    if (busy) return;
    setBusy(true);
    setFailed(null);
    const input = { circleId: circle.id };
    const result = await runWithPending(
      pendingKey(accountId, 'consent_delete_circle', circle.id),
      input,
      (operationId) => data.deleteCircle(input, { operationId, accountId }),
    );
    setBusy(false);
    if (!result.ok) return setFailed(tCircle(circleErrorKey(result.error)));
    onLeft();
  };

  return (
    <section className="consent__section">
      {failed ? (
        <p role="alert" className="field__error">
          {failed}
        </p>
      ) : null}
      <Button variant="danger" busy={busy} onPress={() => setAsking(true)}>
        {tCircle('circle.delete')}
      </Button>
      <ConfirmDialog
        open={asking}
        title={tCircle('circle.deleteConfirm')}
        confirmLabel={tCircle('circle.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => void remove()}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}
