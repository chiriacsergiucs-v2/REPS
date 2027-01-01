// Task 391 (Care Circle screens), with the data adapter faked. The feature is switched off, so the screens are rendered
// directly; the last block checks that the app offers no way to them. Role and Romanian text queries only.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearPendingStore } from '@reps/backend';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tCircle } from '@reps/i18n/circle';
import type { Circle, CircleData, CircleEvent, CircleRoster } from '@reps/domain-consent';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { CircleScreen } from '../../apps/web/src/domains/consent/ui/CircleScreen.tsx';
import { FeedingEventScreen } from '../../apps/web/src/domains/consent/ui/FeedingEventScreen.tsx';
import { COACHING_ROUTES } from '../../apps/web/src/app/routes-coaching.ts';
import { axeViolations, CLIENT, renderApp, WIDTHS } from './setup.tsx';
import './modules/consent.ts';

const ME = 'me' as AccountId;
const C = 'cc000000-0000-4000-8000-000000000001' as Uuid;
const MEMBER = 'dd000000-0000-4000-8000-000000000002' as Uuid;
const INVITE = 'ee000000-0000-4000-8000-000000000003' as Uuid;
const NOW = '2026-12-08T10:00:00.000Z';

const circle = (over: Partial<Circle> = {}): Circle => ({
  id: C,
  profileId: 'p' as Uuid,
  myRole: 'mama',
  isGuardian: true,
  permissions: [
    { category: 'feeding', canWrite: true },
    { category: 'nappy', canWrite: true },
  ],
  ...over,
});
const event = (id: string, over: Partial<CircleEvent> = {}): CircleEvent => ({
  id: id as Uuid,
  kind: 'feeding',
  occurredAt: NOW as never,
  recordedRole: 'bona',
  recordedByMe: false,
  ...over,
});

function fake(
  state: { circles?: Circle[]; events?: CircleEvent[]; roster?: CircleRoster } = {},
): CircleData & Record<keyof CircleData, ReturnType<typeof vi.fn>> {
  return {
    listCircles: vi.fn(async () => ok(state.circles ?? [circle()])),
    listEvents: vi.fn(async () => ok(state.events ?? [])),
    roster: vi.fn(async () => ok(state.roster ?? { members: [], invitations: [] })),
    removeMember: vi.fn(async () => ok({})),
    cancelInvitation: vi.fn(async () => ok({})),
    leaveCircle: vi.fn(async () => ok({})),
    deleteEvent: vi.fn(async () => ok({})),
    deleteCircle: vi.fn(async () => ok({})),
    createCircle: vi.fn(async () => ok({ circleId: C })),
    inviteMember: vi.fn(async () => ok({ code: 'abc123' })),
    acceptInvitation: vi.fn(async () => ok({ circleId: C })),
    logEvent: vi.fn(async () => ok({})),
  } as never;
}

beforeEach(() => clearPendingStore());

const button = (name: string) => screen.getByRole('button', { name });
const findButton = (name: string | RegExp) => screen.findByRole('button', { name });

function list(data: CircleData) {
  render(<CircleScreen data={data} accountId={ME} circleHref={(id) => `/c/${id}`} />);
  return userEvent.setup();
}

function events(data: CircleData, extra: { now?: () => string; onLeft?: () => void } = {}) {
  render(
    <FeedingEventScreen
      data={data}
      accountId={ME}
      circleId={C}
      now={extra.now ?? (() => NOW)}
      onLeft={extra.onLeft ?? (() => undefined)}
    />,
  );
  return userEvent.setup();
}

describe('Task 391 the circle list', () => {
  test('lists each profile by position with my role, or says there is none', async () => {
    list(fake({ circles: [circle(), circle({ id: 'c2' as Uuid, myRole: 'bona' })] }));
    expect(await screen.findByRole('link', { name: tCircle('circle.profile', { n: '2' }) })).toBeTruthy();
    expect(screen.getByText(tCircle('circle.myRole', { role: 'bona' }))).toBeTruthy();
    expect(await axeViolations()).toEqual([]);
  });

  test('an empty list says so', async () => {
    list(fake({ circles: [] }));
    expect(await screen.findByText(tCircle('circle.empty'))).toBeTruthy();
  });

  test('a new profile and joining by code send what was typed', async () => {
    const data = fake({ circles: [] });
    const user = list(data);
    await user.type(screen.getByRole('textbox', { name: tCircle('circle.role') }), 'tata');
    await user.click(button(tCircle('circle.create')));
    await waitFor(() => expect(data.createCircle).toHaveBeenCalledTimes(1));
    expect(data.createCircle.mock.calls[0]?.[0]).toEqual({ role: 'tata' });
    await user.type(screen.getByRole('textbox', { name: tCircle('circle.code') }), 'abc');
    await user.click(button(tCircle('circle.joinAction')));
    await waitFor(() => expect(data.acceptInvitation).toHaveBeenCalledTimes(1));
    expect(data.acceptInvitation.mock.calls[0]?.[0]).toEqual({ code: 'abc' });
  });

  test('an unanswered join is retried under the same id, another code under a new one', async () => {
    const data = fake({ circles: [] });
    data.acceptInvitation.mockResolvedValue(err({ kind: 'unconfirmed' }) as never);
    const user = list(data);
    const code = screen.getByRole('textbox', { name: tCircle('circle.code') });
    await user.type(code, 'abc');
    await user.click(button(tCircle('circle.joinAction')));
    await screen.findByRole('alert');
    await user.click(button(tCircle('circle.joinAction')));
    await user.type(code, 'd');
    await user.click(button(tCircle('circle.joinAction')));
    await waitFor(() => expect(data.acceptInvitation).toHaveBeenCalledTimes(3));
    const ids = data.acceptInvitation.mock.calls.map((c) => (c[1] as { operationId: string }).operationId);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  test('a refused code is said in Romanian', async () => {
    const data = fake({ circles: [] });
    data.acceptInvitation.mockResolvedValue(err({ kind: 'invitation_expired' }) as never);
    const user = list(data);
    await user.type(screen.getByRole('textbox', { name: tCircle('circle.code') }), 'abc');
    await user.click(button(tCircle('circle.joinAction')));
    const field = screen.getByRole('textbox', { name: tCircle('circle.code') });
    await waitFor(() => expect(field.getAttribute('aria-invalid')).toBe('true'));
    expect(screen.getByText(tCircle('circle.error.invitationExpired'))).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(field));
  });
});

describe('Task 391 one profile', () => {
  test('a circle that is not mine reads as not found', async () => {
    events(fake({ circles: [] }));
    expect(await screen.findByText(tCircle('circle.error.notFound'))).toBeTruthy();
  });

  test('each entry says who recorded it, by role', async () => {
    events(fake({ events: [event('1'), event('2', { recordedByMe: true, recordedRole: 'mama', kind: 'nappy' })] }));
    expect(await screen.findByText(tCircle('circle.recordedBy', { role: 'bona' }))).toBeTruthy();
    expect(screen.getByText(tCircle('circle.recordedByMe', { role: 'mama' }))).toBeTruthy();
    expect(await axeViolations()).toEqual([]);
  });

  test('a read-only member is offered no logging, no invitation and no roster', async () => {
    const data = fake({
      circles: [circle({ isGuardian: false, permissions: [{ category: 'feeding', canWrite: false }] })],
    });
    events(data);
    expect(await findButton(tCircle('circle.leave'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: tCircle('circle.log.feeding') })).toBeNull();
    expect(screen.queryByRole('button', { name: tCircle('circle.log.nappy') })).toBeNull();
    expect(screen.queryByRole('button', { name: tCircle('circle.invite.action') })).toBeNull();
    expect(data.roster).not.toHaveBeenCalled();
  });

  test('a writer of one kind is offered only that kind', async () => {
    events(fake({ circles: [circle({ isGuardian: false, permissions: [{ category: 'nappy', canWrite: true }] })] }));
    expect(await findButton(tCircle('circle.log.nappy'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: tCircle('circle.log.feeding') })).toBeNull();
  });

  test('a save without an answer is retried with the same time and id, the next save with new ones', async () => {
    const data = fake();
    data.logEvent.mockResolvedValueOnce(err({ kind: 'unconfirmed' }) as never);
    let at = NOW;
    const user = events(data, { now: () => at });
    await user.click(await findButton(tCircle('circle.log.feeding')));
    await screen.findByRole('alert');
    at = '2026-12-08T10:05:00.000Z';
    await user.click(button(tCircle('circle.log.feeding')));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(tCircle('circle.saved')));
    at = '2026-12-08T11:00:00.000Z';
    await user.click(button(tCircle('circle.log.feeding')));
    await waitFor(() => expect(data.logEvent).toHaveBeenCalledTimes(3));
    const sent = data.logEvent.mock.calls.map((c) => [
      (c[0] as { occurredAt: string }).occurredAt,
      (c[1] as { operationId: string }).operationId,
    ]);
    expect(sent[1]).toEqual(sent[0]);
    expect(sent[2]?.[0]).toBe(at);
    expect(sent[2]?.[1]).not.toBe(sent[0]?.[1]);
  });

  test('a double entry is refused with its own words', async () => {
    const data = fake();
    data.logEvent.mockResolvedValue(err({ kind: 'double_entry' }) as never);
    const user = events(data);
    await user.click(await findButton(tCircle('circle.log.feeding')));
    expect((await screen.findByRole('alert')).textContent).toBe(tCircle('circle.error.doubleEntry'));
  });

  test('a member leaves only after confirming', async () => {
    const data = fake({ circles: [circle({ isGuardian: false })] });
    const onLeft = vi.fn();
    const user = events(data, { onLeft });
    await user.click(await findButton(tCircle('circle.leave')));
    const dialog = await screen.findByRole('alertdialog', { name: tCircle('circle.leaveConfirm') });
    expect(data.leaveCircle).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: tCircle('circle.leave') }));
    await waitFor(() => expect(onLeft).toHaveBeenCalled());
    expect(data.leaveCircle.mock.calls[0]?.[0]).toEqual({ circleId: C });
  });

  test('a cancelled confirmation leaves nothing', async () => {
    const data = fake({ circles: [circle({ isGuardian: false })] });
    const user = events(data);
    await user.click(await findButton(tCircle('circle.leave')));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: t('action.cancel') }));
    expect(data.leaveCircle).not.toHaveBeenCalled();
  });
});

describe('Task 391 the guardian', () => {
  const roster: CircleRoster = {
    members: [{ memberId: MEMBER, role: 'bona' }],
    invitations: [{ invitationId: INVITE, role: 'bunica' }],
  };

  test('removes a member and cancels an invitation, each after confirming', async () => {
    const data = fake({ roster });
    const user = events(data);
    await user.click(await findButton(tCircle('circle.members.remove')));
    const remove = await screen.findByRole('alertdialog', {
      name: tCircle('circle.members.removeConfirm', { role: 'bona' }),
    });
    expect(data.removeMember).not.toHaveBeenCalled();
    await user.click(within(remove).getByRole('button', { name: tCircle('circle.members.remove') }));
    await waitFor(() => expect(data.roster).toHaveBeenCalledTimes(2));
    expect(data.removeMember.mock.calls[0]?.[0]).toEqual({ circleId: C, memberId: MEMBER });
    await user.click(await findButton(tCircle('circle.members.cancelInvite')));
    const cancel = await screen.findByRole('alertdialog', {
      name: tCircle('circle.members.cancelInviteConfirm', { role: 'bunica' }),
    });
    await user.click(within(cancel).getByRole('button', { name: tCircle('circle.members.cancelInvite') }));
    await waitFor(() => expect(data.cancelInvitation).toHaveBeenCalledTimes(1));
    expect(data.cancelInvitation.mock.calls[0]?.[0]).toEqual({ invitationId: INVITE });
  });

  test('deletes an entry and the child profile, each only after confirming', async () => {
    const data = fake({ events: [event('1')] });
    const onLeft = vi.fn();
    const user = events(data, { onLeft });
    await user.click(await findButton(new RegExp(`^${tCircle('circle.event.delete')}: `)));
    const entry = await screen.findByRole('alertdialog', { name: tCircle('circle.event.deleteConfirm') });
    expect(data.deleteEvent).not.toHaveBeenCalled();
    await user.click(within(entry).getByRole('button', { name: tCircle('circle.event.delete') }));
    await waitFor(() => expect(data.deleteEvent).toHaveBeenCalledTimes(1));
    expect(data.deleteEvent.mock.calls[0]?.[0]).toEqual({ eventId: '1' });
    await user.click(button(tCircle('circle.delete')));
    const profile = await screen.findByRole('alertdialog', { name: tCircle('circle.deleteConfirm') });
    expect(data.deleteCircle).not.toHaveBeenCalled();
    await user.click(within(profile).getByRole('button', { name: tCircle('circle.delete') }));
    await waitFor(() => expect(onLeft).toHaveBeenCalled());
    expect(data.deleteCircle.mock.calls[0]?.[0]).toEqual({ circleId: C });
  });

  test('a caregiver is offered no delete', async () => {
    events(fake({ circles: [circle({ isGuardian: false })], events: [event('1')] }));
    await screen.findByText(tCircle('circle.recordedBy', { role: 'bona' }));
    expect(screen.queryByRole('button', { name: new RegExp(`^${tCircle('circle.event.delete')}`) })).toBeNull();
    expect(screen.queryByRole('button', { name: tCircle('circle.delete') })).toBeNull();
  });

  test('invites with the chosen permissions and shows the code once', async () => {
    const data = fake();
    const user = events(data);
    await user.type(await screen.findByRole('textbox', { name: tCircle('circle.role') }), 'bona');
    const kind = (name: 'feeding' | 'nappy') => tCircle(`circle.kind.${name}`);
    await user.click(screen.getByRole('checkbox', { name: tCircle('circle.invite.write', { kind: kind('feeding') }) }));
    await user.click(screen.getByRole('checkbox', { name: tCircle('circle.invite.read', { kind: kind('nappy') }) }));
    await user.click(button(tCircle('circle.invite.action')));
    expect((await screen.findByText(new RegExp('abc123'))).textContent).toContain(tCircle('circle.invite.code'));
    expect(data.inviteMember.mock.calls[0]?.[0]).toEqual({
      circleId: C,
      role: 'bona',
      permissions: [
        { category: 'feeding', canWrite: true },
        { category: 'nappy', canWrite: false },
      ],
    });
  });

  test('an invitation answered without its code asks for another one', async () => {
    const data = fake();
    data.inviteMember.mockResolvedValue(ok({}) as never);
    const user = events(data);
    await user.click(await findButton(tCircle('circle.invite.action')));
    expect(await screen.findByText(tCircle('circle.invite.again'))).toBeTruthy();
  });
});

describe('the latest entries and removals', () => {
  const many = (n: number) => Array.from({ length: n }, (_, i) => event(String(i)));

  test.each([
    [99, false],
    [100, true],
  ])('with %i entries the latest-100 line is shown: %s', async (n, shown) => {
    events(fake({ events: many(n) }));
    await screen.findAllByText(tCircle('circle.recordedBy', { role: 'bona' }));
    expect(screen.queryByText(tCircle('circle.eventsCapped', { n: '100' })) !== null).toBe(shown);
  });

  test('removing a member moves focus to the next row', async () => {
    const data = fake();
    const invitations = [{ invitationId: INVITE, role: 'bunica' }];
    data.roster.mockResolvedValue(ok({ members: [], invitations }));
    data.roster.mockResolvedValueOnce(ok({ members: [{ memberId: MEMBER, role: 'bona' }], invitations }));
    const user = events(data);
    await user.click(await findButton(tCircle('circle.members.remove')));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: tCircle('circle.members.remove') }));
    await waitFor(() => expect(document.activeElement).toBe(button(tCircle('circle.members.cancelInvite'))));
  });
});

describe('Task 391 (4) switched off', () => {
  test('no circle route is registered', () => {
    expect(COACHING_ROUTES.filter((r) => r.pattern.includes('/cerc'))).toEqual([]);
  });

  test.each(WIDTHS)('at %i px Connections offers no circle and the address is not found', async (width) => {
    const first = renderApp({ route: '/conexiuni', account: CLIENT, width });
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.queryByRole('link', { name: tCircle('circle.title') })).toBeNull();
    first.unmount();
    renderApp({ route: '/conexiuni/cerc', account: CLIENT, width });
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
  });
});
