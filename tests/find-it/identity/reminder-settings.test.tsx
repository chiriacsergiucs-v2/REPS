// Row 87 (Task 110; T-191, T-194, T-195, T-198, T-201, T-216): SCR-111 Notification settings and SCR-112 Meal
// reminders: set, change, switch off, the errors, a stale revision, and the routes with F-009 or F-040 off.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tReminders } from '@reps/i18n/reminders';
import { err } from '@reps/shared/result';
import type { NotificationPreference } from '@reps/domain-identity/model';
import { fakeIdentity, type FakeIdentity } from '../fakes/identity.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS, type Width } from '../setup.tsx';
import '../modules/identity.ts';

const STORED: NotificationPreference = {
  kind: 'meal_reminder',
  localTime: '08:00',
  timeZone: 'Europe/Bucharest',
  weekdays: [1, 3],
  channel: 'email',
  enabled: true,
  revision: 4,
};

const open = (width: Width, identity: FakeIdentity, route = '/setari/mementouri') =>
  renderApp({ route, width, account: CLIENT, data: { identity } });
const time = () => screen.findByRole<HTMLInputElement>('textbox', { name: tReminders('reminders.field.time') });
const save = () => screen.getByRole('button', { name: tReminders('reminders.save') });
const statuses = () => screen.getAllByRole('status').map((s) => s.textContent);
const saves = (identity: FakeIdentity) => identity.calls.filter((c) => c === 'saveNotificationPreference').length;

describe.each(WIDTHS)('SCR-111 and SCR-112 at %i px', (width) => {
  test('SCR-111 opens from the account row and leads to the meal reminder', async () => {
    const { user } = open(width, fakeIdentity(), '/cont');
    await user.click(await screen.findByRole('link', { name: t('account.notifications') }));
    expect(await screen.findByRole('heading', { level: 1, name: tReminders('notifications.title') })).toBeTruthy();
    expect(screen.getByText(tReminders('notifications.appWorks'))).toBeTruthy();
    expectHeadingOutline();
    await user.click(screen.getByRole('link', { name: tReminders('notifications.mealLink') }));
    expect(await screen.findByRole('heading', { level: 1, name: tReminders('reminders.title') })).toBeTruthy();
  });

  test('set, then change, then switch off: each save uses the revision read', async () => {
    const identity = fakeIdentity();
    const { user } = open(width, identity);
    await user.type(await time(), '13:30');
    expect(statuses()).toContain(tReminders('reminders.state.none'));
    expect(screen.queryByRole('button', { name: tReminders('reminders.switchOff') })).toBeNull();
    await user.click(save());
    await waitFor(() => expect(statuses()).toContain(tReminders('reminders.saved')));
    expect(identity.preferences[0]).toMatchObject({ localTime: '13:30', enabled: true, revision: 1 });
    await user.clear(await time());
    await user.type(await time(), '14:00');
    await user.click(screen.getByRole('radio', { name: tReminders('reminders.channel.in_app') }));
    await user.click(save());
    await waitFor(() => expect(identity.preferences[0]?.revision).toBe(2));
    expect(identity.preferences[0]).toMatchObject({ localTime: '14:00', channel: 'in_app' });
    await user.click(screen.getByRole('button', { name: tReminders('reminders.switchOff') }));
    await waitFor(() => expect(statuses()).toContain(tReminders('reminders.switchedOff')));
    expect(identity.preferences[0]).toMatchObject({ enabled: false, revision: 3 });
    await waitFor(() => expect(statuses()).toContain(tReminders('reminders.state.off')));
    expect(screen.queryByRole('button', { name: tReminders('reminders.switchOff') })).toBeNull();
  });

  test.each([
    ['25:00', 'reminders.error.localTime'],
    ['', 'reminders.error.localTime'],
  ] as const)('the time %j is refused with its message and nothing is sent', async (value, key) => {
    const identity = fakeIdentity();
    const { user } = open(width, identity);
    const field = await time();
    if (value) await user.type(field, value);
    await user.click(save());
    expect((await screen.findAllByText(tReminders(key))).length).toBeGreaterThan(0);
    expect(saves(identity)).toBe(0);
  });

  test("a field problem from the server is shown on that field, and an unknown failure says it isn't saved", async () => {
    const identity = fakeIdentity();
    identity.preferences = [STORED];
    identity.saveNotificationPreference = async () => err({ kind: 'invalid', field: 'timeZone', code: 'invalid' });
    const { user } = open(width, identity);
    await time();
    await user.click(save());
    expect((await screen.findAllByText(tReminders('reminders.error.timeZone'))).length).toBeGreaterThan(0);
    identity.saveNotificationPreference = async () => err({ kind: 'unconfirmed' });
    await user.click(save());
    await waitFor(() => expect(statuses()).toContain(tReminders('reminders.notSaved')));
  });

  test('a retry of an unconfirmed save sends the same operation id', async () => {
    const identity = fakeIdentity();
    identity.preferences = [STORED];
    const ids: string[] = [];
    identity.saveNotificationPreference = async (_input, opts) => {
      ids.push(opts.operationId);
      return err({ kind: 'unconfirmed' });
    };
    const { user } = open(width, identity);
    await time();
    await user.click(save());
    await waitFor(() => expect(statuses()).toContain(tReminders('reminders.notSaved')));
    await user.click(save());
    await waitFor(() => expect(ids).toHaveLength(2));
    expect(ids[1]).toBe(ids[0]);
  });

  test('a stale revision says so and loads the current values', async () => {
    const identity = fakeIdentity();
    identity.preferences = [STORED];
    const { user } = open(width, identity);
    const field = await time();
    expect(field.value).toBe('08:00');
    identity.preferences = [{ ...STORED, localTime: '09:15', revision: 5 }];
    await user.click(save());
    await waitFor(() => expect(statuses()).toContain(tReminders('reminders.stale')));
    await waitFor(async () => expect((await time()).value).toBe('09:15'));
  });

  test('a failed read shows the error with a retry', async () => {
    const identity = fakeIdentity();
    const read = identity.getNotificationPreferences.bind(identity);
    identity.getNotificationPreferences = async () => err({ kind: 'offline' });
    const { user } = open(width, identity);
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    identity.getNotificationPreferences = read;
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect((await time()).value).toBe('');
  });
});

describe('T-201 the settings routes (RT-70, RT-71)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  test.each<[string[], string[]]>([
    [[], ['RT-70', 'RT-71']],
    [['__FEATURE_F_040__'], ['RT-70']],
    [['__FEATURE_F_009__'], []],
  ])('with %j off the settings routes are %j', async (off, expected) => {
    vi.resetModules();
    for (const feature of off) vi.stubGlobal(feature, false);
    const { ROUTES } = await import('../../../apps/web/src/app/routes.ts');
    expect(ROUTES.filter((r) => r.pattern.startsWith('/setari/')).map((r) => r.id)).toEqual(expected);
  });
});
