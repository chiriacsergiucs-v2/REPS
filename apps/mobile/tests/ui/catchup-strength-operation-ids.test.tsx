// D-729 catch-up, row "Task 833": the strength dialogs and the mobile rest timer keep the operation id of an
// unconfirmed command and use a new one after a definitive answer (BR-019). The real pending runner is used; only the
// id source counts.
import { clearPendingStore, setUuidSource } from '@reps/backend';
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { EX, draft, state, strength } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, err, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-strength-mocks.tsx').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-strength-mocks.tsx');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
}));

import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';

let ids = 0;
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const open = async () => {
  await renderInSession(<ActiveWorkoutScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
  await screen.findByText('Genuflexiuni');
};
const fromMenu = async (entry: string) => {
  await press(t('exercise.menu', { exercise: 'Genuflexiuni' }));
  await press(entry);
};
/** The operation id of each call of a command. */
const sent = (command: string) => (strength[command]?.mock.calls ?? []).map((c) => c[1].operationId as string);
const unconfirmed = () => err({ kind: 'unconfirmed' });
const refused = () => err({ kind: 'consent_required' });
const reminder = { exerciseId: EX, body: 'Spatele drept', revision: 2, deletedAt: null };

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  state.online = true;
  clearPendingStore();
  ids = 0;
  setUuidSource(() => `00000000-0000-4000-8000-00000000000${(ids += 1)}`);
  strength.loadDraft = jest.fn(async () => ok(draft()));
  strength.saveDraft = jest.fn(async () => ok(undefined));
  strength.listExercises = jest.fn(async () => ok([{ id: EX, name: 'Genuflexiuni', revision: 1 }]));
  strength.restTimers = jest.fn(async () => ok([]));
  strength.reminders = jest.fn(async () => ok([]));
  strength.equipment = jest.fn(async () => ok(null));
  strength.resumePrefill = jest.fn(async () => null);
});

/** Unconfirmed, the same press again, then (after a definitive refusal) a third press: two ids in total. */
const holdsThenRenews = async (command: string, save: () => Promise<unknown>) => {
  await save();
  await waitFor(() => expect(sent(command)).toHaveLength(1));
  await save();
  await waitFor(() => expect(sent(command)).toHaveLength(2));
  await save();
  await waitFor(() => expect(sent(command)).toHaveLength(3));
  const [first, second, third] = sent(command);
  expect(second).toBe(first);
  expect(third).not.toBe(first);
};
const answers = () =>
  jest
    .fn()
    .mockImplementationOnce(async () => unconfirmed())
    .mockImplementation(async () => refused());

describe('held operation id of the strength dialogs and the rest timer', () => {
  it('rest timer', async () => {
    strength.setRestTimer = answers();
    await open();
    await fromMenu(t('exercise.restTimer'));
    await fireEvent.press(await screen.findByRole('checkbox', { name: t('timer.enable') }));
    await fireEvent.changeText(screen.getByLabelText(t('timer.minutes')), '2');
    await holdsThenRenews('setRestTimer', () => press(t('action.save')));
    expect(await screen.findByText(t('consent.required'))).toBeTruthy();
  });

  it('rest timer: the id survives closing and opening the sheet, and a changed duration gets a new one', async () => {
    strength.setRestTimer = jest.fn(async () => unconfirmed());
    // An unconfirmed sheet keeps its input; closing it asks first, and the answer here is "discard".
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await open();
    const save = async (minutes: string) => {
      await fromMenu(t('exercise.restTimer'));
      await fireEvent.press(await screen.findByRole('checkbox', { name: t('timer.enable') }));
      await fireEvent.changeText(screen.getByLabelText(t('timer.minutes')), minutes);
      await press(t('action.save'));
      await press(t('action.close'));
    };
    await save('2');
    await save('2');
    await save('3');
    const [first, second, third] = sent('setRestTimer');
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });

  it('rename', async () => {
    strength.renameExercise = answers();
    await open();
    await fromMenu(t('exercise.rename'));
    await fireEvent.changeText(await screen.findByLabelText(t('rename.label')), 'Back squat');
    await holdsThenRenews('renameExercise', () => press(t('action.save')));
  });

  it('reminder save', async () => {
    strength.saveReminder = answers();
    await open();
    await fromMenu(t('exercise.reminder'));
    await fireEvent.changeText(await screen.findByLabelText(t('reminder.text')), 'Spatele drept');
    await holdsThenRenews('saveReminder', () => press(t('action.save')));
  });

  it('reminder removal', async () => {
    strength.reminders = jest.fn(async () => ok([reminder]));
    strength.setReminderDeleted = answers();
    await open();
    await fromMenu(t('exercise.reminder'));
    await holdsThenRenews('setReminderDeleted', () => press(t('reminder.remove')));
  });

  it('reminder Undo', async () => {
    strength.reminders = jest.fn(async () => ok([reminder]));
    strength.setReminderDeleted = jest
      .fn()
      .mockImplementationOnce(async () => ok({ ...reminder, revision: 3, deletedAt: '2026-12-17T10:00:00.000Z' }))
      .mockImplementationOnce(async () => unconfirmed())
      .mockImplementation(async () => ok({ ...reminder, revision: 4 }));
    await open();
    await fromMenu(t('exercise.reminder'));
    await press(t('reminder.remove'));
    await press(t('action.undoDelete'));
    await waitFor(() => expect(sent('setReminderDeleted')).toHaveLength(2));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    await press(t('action.undoDelete'));
    await waitFor(() => expect(sent('setReminderDeleted')).toHaveLength(3));
    const [removal, undo, retry] = sent('setReminderDeleted');
    expect(undo).not.toBe(removal);
    expect(retry).toBe(undo);
  });

  it('create exercise', async () => {
    strength.createExercise = answers();
    await open();
    await press(t('active.addExercise'));
    await fireEvent.changeText(await screen.findByLabelText(t('picker.search')), 'Ramat');
    await holdsThenRenews('createExercise', () => press(t('picker.create', { name: 'Ramat' })));
  });

  it('plate equipment', async () => {
    strength.saveEquipment = answers();
    await open();
    await press(t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }));
    await press(t('active.plates'));
    await fireEvent.press(screen.getAllByRole('radio', { name: 'kg' }).at(-1) as never);
    await fireEvent.changeText(screen.getByLabelText(t('plates.bar')), '20');
    await fireEvent.press(screen.getByRole('radio', { name: t('plates.collarsNo') }));
    await press(t('plates.addPair'));
    await fireEvent.changeText(screen.getByLabelText(new RegExp(`^${t('plates.pairMass')}`)), '20');
    await fireEvent.changeText(screen.getByLabelText(new RegExp(`^${t('plates.pairCount')}`)), '2');
    await fireEvent.changeText(screen.getByLabelText(t('plates.target')), '100');
    await holdsThenRenews('saveEquipment', () => press(t('plates.calculate')));
    expect(await screen.findByText(t('plates.inventoryNotSaved'))).toBeTruthy();
  });
});
