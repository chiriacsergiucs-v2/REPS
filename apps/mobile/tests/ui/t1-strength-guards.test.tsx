// planning/test-gaps.md UI audit B6, the strength screens besides the active workout: what Android back does with an open
// form (activity) or a preview (reassign), the schedule sheet's question and pull to refresh on the workouts list.
import { weekStartOfDate } from '@reps/domain-strength';
import { formatCivilDate, t } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import { tReassign } from '@reps/i18n/reassign';
import { civilDateAt, deviceZone } from '@reps/shared/time';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { EX, EX2, deferred, strength, workout } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockGuard: { active: boolean; leave: (event: { data: { action: unknown } }) => void } = {
  active: false,
  leave: () => undefined,
};
jest.mock('expo-router', () => ({
  ...jest.requireActual('./catchup-strength-mocks.tsx').expoRouter(),
  usePreventRemove: (active: boolean, leave: (typeof mockGuard)['leave']) =>
    Object.assign(mockGuard, { active, leave }),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
  // Plain objects: the mock proxy would answer `then` and never resolve.
  loadActivityServer: async () => ({ listActivities: async () => ({ ok: true, value: [] }) }),
  backendScheduleServer: {
    readWeekSchedule: async (weekStart: string) => ({ ok: true, value: { weekStart, days: [], overrides: [] } }),
  },
}));

import { ActivityScreen } from '../../src/features/strength/ActivityScreen.tsx';
import { ReassignScreen } from '../../src/features/strength/ReassignScreen.tsx';
import { ScheduleScreen } from '../../src/features/strength/ScheduleScreen.tsx';
import { WorkoutsScreen } from '../../src/features/strength/WorkoutsScreen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const answer = (which: string) =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.find((b) => b.text === which)?.onPress?.();
  });
const back = () => act(async () => mockGuard.leave({ data: { action: 'back' } }));

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  Object.assign(mockGuard, { active: false, leave: () => undefined });
});
afterEach(() => jest.restoreAllMocks());

describe('activity form and Android back', () => {
  const kind = () => screen.queryByLabelText(tActivity('activity.field.kind'));
  const openForm = async () => {
    await open(<ActivityScreen />);
    await press(tActivity('activity.add'));
    expect(mockGuard.active).toBe(true);
  };

  it('closes a form with nothing typed without a question', async () => {
    const alert = answer(t('note.keepEditing'));
    await openForm();
    await back();
    expect(alert).not.toHaveBeenCalled();
    expect(kind()).toBeNull();
    expect(mockGuard.active).toBe(false);
  });

  it.each([
    ['keeps it on "keep editing"', t('note.keepEditing'), true],
    ['closes it on "discard"', t('food.form.discard'), false],
  ])('asks about a typed form and %s', async (_name, button, kept) => {
    const alert = answer(button);
    await openForm();
    await fireEvent.changeText(screen.getByLabelText(tActivity('activity.field.kind')), 'Alergare');
    await back();
    expect(alert).toHaveBeenCalledTimes(1);
    expect(kind() !== null).toBe(kept);
  });
});

describe('reassign preview and Android back', () => {
  it('returns to the selection, and does nothing while the change is sent', async () => {
    const sent = deferred<unknown>();
    strength.listExerciseSessions = jest.fn(async () => ok([workout()]));
    strength.listExercises = jest.fn(async () =>
      ok([
        { id: EX, name: 'Genuflexiuni', revision: 1 },
        { id: EX2, name: 'Ramat', revision: 1 },
      ]),
    );
    strength.reassignSets = jest.fn(() => sent.promise);
    await open(<ReassignScreen exerciseId={EX as never} sessionNoteCounts={async () => new Map()} />);
    const toPreview = async () => {
      await fireEvent.press(screen.getByRole('radio', { name: 'Ramat' }));
      await press(tReassign('strength.reassign.preview'));
    };
    await fireEvent.press((await screen.findAllByRole('checkbox'))[0] as never);
    expect(mockGuard.active).toBe(false);
    await toPreview();
    expect(mockGuard.active).toBe(true);
    await back();
    expect(screen.queryByText(tReassign('strength.reassign.previewTitle'))).toBeNull();
    expect(mockGuard.active).toBe(false);
    await toPreview();
    await press(tReassign('strength.reassign.confirm'));
    await back();
    expect(screen.getByText(tReassign('strength.reassign.previewTitle'))).toBeTruthy();
  });
});

describe('schedule sheet', () => {
  const monday = weekStartOfDate(civilDateAt(new Date().toISOString() as never, deviceZone()));
  const changeDay = t('schedule.changeDay', {
    day: t('schedule.weekday.1').toLowerCase(),
    date: formatCivilDate(monday, 'dayMonth'),
  });
  const save = () => screen.queryByRole('button', { name: t('schedule.sheet.save') });
  const openSheet = async () => {
    await open(<ScheduleScreen />);
    await press(changeDay);
  };

  it('closes without a question when no action is chosen', async () => {
    const alert = answer(t('note.keepEditing'));
    await openSheet();
    await press(t('action.cancel'));
    expect(alert).not.toHaveBeenCalled();
    expect(save()).toBeNull();
  });

  it.each([
    ['stays open on "keep editing"', t('note.keepEditing'), true],
    ['closes on "discard"', t('food.form.discard'), false],
  ])('asks before a chosen action is dropped and %s', async (_name, button, kept) => {
    const alert = answer(button);
    await openSheet();
    await fireEvent.press(await screen.findByRole('radio', { name: t('schedule.action.skip') }));
    await press(t('action.cancel'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(save() !== null).toBe(kept);
  });
});

describe('pull to refresh on the workouts list', () => {
  it('reads the draft and the sessions again and shows what came', async () => {
    strength.loadDraft = jest.fn(async () => ok(null));
    strength.listSessions = jest.fn(async () => ok([]));
    await open(<WorkoutsScreen />);
    expect(await screen.findByText(t('workouts.empty'))).toBeTruthy();
    strength.listSessions.mockImplementation(async () => ok([workout()]));
    // The list carries its RefreshControl as an element in a prop; the pull is that element's `onRefresh`.
    const control = () =>
      screen.container.queryAll((node) => node.props.refreshControl !== undefined)[0]?.props.refreshControl as {
        props: { onRefresh: () => void };
      };
    await act(async () => control().props.onRefresh());
    await waitFor(() => expect(screen.queryByText(t('workouts.empty'))).toBeNull());
    expect(screen.getByText(/Genuflexiuni/)).toBeTruthy();
    expect(strength.loadDraft).toHaveBeenCalledTimes(2);
  });
});
