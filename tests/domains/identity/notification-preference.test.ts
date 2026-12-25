// Row 86 (Task 109; T-175, T-217, T-243): the notification preference model and the adapter over the network door.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  preferenceProblemKey,
  validatePreference,
  type NotificationDraft,
  type PreferenceField,
} from '@reps/domain-identity/model';
import type { AccountId, OperationId } from '@reps/shared/ids';
import { toPreference } from '../../../packages/domain-identity/src/data/notification.ts';

const door = vi.hoisted(() => ({ runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  runCommand: door.runCommand,
}));
const { identityData } = await import('@reps/domain-identity/data');

const raw = {
  kind: 'meal_reminder',
  localTime: '08:00',
  timeZone: 'Europe/Bucharest',
  weekdays: [3, 1, 2],
  channel: 'email',
  enabled: true,
};

describe('validatePreference', () => {
  test('a valid value returns the draft with the weekdays sorted', () => {
    expect(validatePreference(raw)).toEqual({ ok: true, value: { ...raw, weekdays: [1, 2, 3] } });
  });

  test.each([
    ['kind', { kind: 'push' }, 'invalid'],
    ['localTime', { localTime: '24:00' }, 'invalid'],
    ['localTime', { localTime: '8:00' }, 'invalid'],
    ['localTime', { localTime: '' }, 'invalid'],
    ['timeZone', { timeZone: 'Nowhere/City' }, 'invalid'],
    ['weekdays', { weekdays: [] }, 'invalid'],
    ['weekdays', { weekdays: [0] }, 'invalid'],
    ['weekdays', { weekdays: [8] }, 'invalid'],
    ['weekdays', { weekdays: [1, 1] }, 'duplicate'],
    ['channel', { channel: 'web_push' }, 'invalid'],
    ['channel', { kind: 'coaching_digest', channel: 'in_app' }, 'digest_email_only'],
  ])('a wrong %s (%o) is a typed problem, never repaired', (field, change, code) => {
    expect(validatePreference({ ...raw, ...change })).toEqual({
      ok: false,
      error: { kind: 'invalid', field, code },
    });
  });

  test.each(['00:00', '23:59'])('the boundary time %s is accepted', (localTime) => {
    expect(validatePreference({ ...raw, localTime }).ok).toBe(true);
  });
});

describe('preferenceProblemKey', () => {
  test.each<[PreferenceField, string, string]>([
    ['kind', 'invalid', 'reminders.error.kind'],
    ['localTime', 'invalid', 'reminders.error.localTime'],
    ['timeZone', 'invalid', 'reminders.error.timeZone'],
    ['weekdays', 'invalid', 'reminders.error.weekdays'],
    ['weekdays', 'duplicate', 'reminders.error.weekdaysDuplicate'],
    ['channel', 'invalid', 'reminders.error.channel'],
    ['channel', 'digest_email_only', 'reminders.error.digestChannel'],
    ['enabled', 'invalid', 'reminders.error.enabled'],
    ['baseRevision', 'invalid', 'reminders.error.baseRevision'],
  ])('%s %s has its own message key', (field, code, key) => {
    expect(preferenceProblemKey({ kind: 'invalid', field, code })).toBe(key);
  });
});

describe('toPreference', () => {
  const row = { ...raw, weekdays: [1, 5], revision: 2 };
  test('a stored row parses', () => {
    expect(toPreference(row)).toEqual(row);
  });
  test.each([
    ['null', null],
    ['a string', 'x'],
    ['an unknown kind', { ...row, kind: 'push' }],
    ['an unknown channel', { ...row, channel: 'sms' }],
    ['a numeric time', { ...row, localTime: 800 }],
    ['a missing zone', { ...row, timeZone: undefined }],
    ['a text enabled', { ...row, enabled: 'true' }],
    ['a text revision', { ...row, revision: '2' }],
    ['weekdays that are not a list', { ...row, weekdays: '1' }],
    ['a weekday outside 1 to 7', { ...row, weekdays: [1, 9] }],
  ])('%s is dropped', (_name, value) => {
    expect(toPreference(value)).toBeNull();
  });
});

describe('identityData.saveNotificationPreference', () => {
  const draft: NotificationDraft = { ...raw, weekdays: [1], kind: 'meal_reminder', channel: 'email' };
  const opts = { operationId: 'op' as OperationId, accountId: 'acc' as AccountId };
  const save = () => identityData.saveNotificationPreference({ draft, baseRevision: 3 }, opts);
  beforeEach(() => door.runCommand.mockReset());

  test('sends the draft with its base revision and the operation id, and returns the stored row', async () => {
    door.runCommand.mockResolvedValue({ ok: true, value: { ...draft, revision: 4 } });
    expect(await save()).toEqual({ ok: true, value: { ...draft, revision: 4 } });
    expect(door.runCommand).toHaveBeenCalledWith(
      'identity_save_notification_preference',
      { p_input: { ...draft, baseRevision: 3 } },
      { ...opts, overwrites: JSON.stringify(['notification', draft.kind]) },
    );
  });

  test('an answer that is not a preference is a refusal, not a saved row', async () => {
    door.runCommand.mockResolvedValue({ ok: true, value: {} });
    expect(await save()).toEqual({ ok: false, error: { kind: 'invalid', field: 'kind', code: 'invalid' } });
  });

  test('a stale revision carries the current row, parsed', async () => {
    door.runCommand.mockResolvedValue({
      ok: false,
      error: { kind: 'stale_revision', currentRevision: 5, current: { ...draft, revision: 5 } },
    });
    expect(await save()).toEqual({
      ok: false,
      error: { kind: 'stale_revision', currentRevision: 5, current: { ...draft, revision: 5 } },
    });
  });

  test('any other refusal passes through', async () => {
    door.runCommand.mockResolvedValue({ ok: false, error: { kind: 'unconfirmed' } });
    expect(await save()).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
  });
});
