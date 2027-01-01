// Row 833 (BR-019, A3-12): the dialogs of the active workout hold the operation id of a command whose answer is
// unconfirmed, so the retry sends the same id; a definitive answer forgets it. SCR-024 create, SCR-025 plates,
// SCR-026 rest timer, SCR-027 reminder (save, remove, undo) and SCR-028 rename.
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { newDraft, addSet } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import type { OperationId, Uuid } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import type { Decimal } from '@reps/shared/decimal';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(resetStrength);

const NAME = 'Ramat cu bara';
type Command =
  'createExercise' | 'renameExercise' | 'saveReminder' | 'setReminderDeleted' | 'setRestTimer' | 'saveEquipment';

/** Records the operation id of every call of a command; `lose()` makes the next call answer "unconfirmed". */
function watch(strength: FakeStrength, command: Command) {
  const ids: OperationId[] = [];
  let lost = 0;
  const real = (strength[command] as (...args: unknown[]) => Promise<unknown>).bind(strength);
  Object.assign(strength, {
    [command]: async (input: unknown, opts: { operationId: OperationId }) => {
      ids.push(opts.operationId);
      if (lost === 0) return real(input, opts);
      lost -= 1;
      return err({ kind: 'unconfirmed' });
    },
  });
  return { ids, lose: () => void (lost += 1) };
}

/** An open workout with one set of the exercise, on SCR-021. */
function workout() {
  const strength = fakeStrength();
  const exercise = strength.seedExercise(NAME);
  const draft = newDraft({
    sessionId: 'd0000000-0000-4000-8000-000000000001' as Uuid,
    accountId: CLIENT.id,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  strength.draft = addSet(draft, {
    id: 's0000000-0000-4000-8000-000000000001' as Uuid,
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    loadValue: '30' as Decimal,
    loadUnit: 'kg',
    reps: 8,
    savedAt: '2026-12-08T08:05:00.000Z' as Instant,
  });
  return { strength, exercise };
}

const openSheet = async (user: UserEvent, item: 'exercise.rename' | 'exercise.reminder' | 'exercise.restTimer') => {
  await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: NAME }) }));
  await user.click(screen.getByRole('menuitem', { name: t(item) }));
};
const dialog = async (name: string) => within(await screen.findByRole('dialog', { name }));
const unconfirmed = () => screen.findByText(t('state.unconfirmed'));
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

describe('held operation id in the workout dialogs', () => {
  test('SCR-024 create: the retry reuses the id and one exercise is made', async () => {
    const { strength } = workout();
    const calls = watch(strength, 'createExercise');
    const { user } = renderStrength({ route: '/antrenamente/activ', strength });
    await user.click(await screen.findByRole('button', { name: t('active.addExercise') }));
    const picker = await dialog(t('picker.title'));
    await user.type(picker.getByRole('textbox', { name: t('picker.search') }), 'Genuflexiuni');
    calls.lose();
    await user.click(picker.getByRole('button', { name: t('picker.create', { name: 'Genuflexiuni' }) }));
    await unconfirmed();
    await user.click(picker.getByRole('button', { name: t('picker.create', { name: 'Genuflexiuni' }) }));
    await closed();
    expect(calls.ids).toHaveLength(2);
    expect(calls.ids[1]).toBe(calls.ids[0]);
    expect(strength.exercises.filter((e) => e.name === 'Genuflexiuni')).toHaveLength(1);
  });

  test('SCR-028 rename: closing and reopening keeps the id; another name takes a new one', async () => {
    const { strength } = workout();
    const calls = watch(strength, 'renameExercise');
    const { user } = renderStrength({ route: '/antrenamente/activ', strength });
    const rename = async (name: string) => {
      await openSheet(user, 'exercise.rename');
      const sheet = await dialog(t('rename.title'));
      const field = sheet.getByRole('textbox', { name: t('rename.label') });
      await user.clear(field);
      await user.type(field, name);
      await user.click(sheet.getByRole('button', { name: t('action.save') }));
    };
    // The typed name differs from the saved one, so closing asks first (audit P5-23).
    const discard = async () => {
      await user.keyboard('{Escape}');
      await user.click(await screen.findByRole('button', { name: t('dialog.discard.confirm') }));
      await closed();
    };
    calls.lose();
    await rename('Ramat');
    await unconfirmed();
    await discard();
    calls.lose();
    await rename('Ramat');
    await unconfirmed();
    await discard();
    await rename('Ramat lat');
    await closed();
    expect(calls.ids).toHaveLength(3);
    expect(calls.ids[1]).toBe(calls.ids[0]);
    expect(calls.ids[2]).not.toBe(calls.ids[0]);
  });

  test('SCR-027 reminder: save and remove retry with their held id; undo takes its own id', async () => {
    const { strength } = workout();
    const saves = watch(strength, 'saveReminder');
    const removals = watch(strength, 'setReminderDeleted');
    const { user } = renderStrength({ route: '/antrenamente/activ', strength });
    const title = t('reminder.title', { exercise: NAME });

    await openSheet(user, 'exercise.reminder');
    let sheet = await dialog(title);
    await user.type(sheet.getByRole('textbox', { name: t('reminder.text') }), 'Spatele drept');
    saves.lose();
    await user.click(sheet.getByRole('button', { name: t('action.save') }));
    await unconfirmed();
    await user.click(sheet.getByRole('button', { name: t('action.save') }));
    await closed();
    expect(saves.ids).toHaveLength(2);
    expect(saves.ids[1]).toBe(saves.ids[0]);

    await openSheet(user, 'exercise.reminder');
    sheet = await dialog(title);
    removals.lose();
    await user.click(sheet.getByRole('button', { name: t('reminder.remove') }));
    await unconfirmed();
    await user.click(sheet.getByRole('button', { name: t('reminder.remove') }));
    await closed();
    expect(removals.ids).toHaveLength(2);
    expect(removals.ids[1]).toBe(removals.ids[0]);
    // The restore is another intent, so it does not borrow the removal's id.
    await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await screen.findByText(t('reminder.cue', { text: 'Spatele drept' }));
    expect(removals.ids).toHaveLength(3);
    expect(removals.ids[2]).not.toBe(removals.ids[0]);
  });

  test('SCR-027 reminder undo refused for good shows the error and offers no retry', async () => {
    const { strength } = workout();
    const { user } = renderStrength({ route: '/antrenamente/activ', strength });
    await openSheet(user, 'exercise.reminder');
    const sheet = await dialog(t('reminder.title', { exercise: NAME }));
    await user.type(sheet.getByRole('textbox', { name: t('reminder.text') }), 'Spatele drept');
    await user.click(sheet.getByRole('button', { name: t('action.save') }));
    await closed();
    await openSheet(user, 'exercise.reminder');
    await user.click(
      (await dialog(t('reminder.title', { exercise: NAME }))).getByRole('button', { name: t('reminder.remove') }),
    );
    await closed();
    Object.assign(strength, { setReminderDeleted: async () => err({ kind: 'stale_revision' }) });
    await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(screen.queryByRole('button', { name: t('action.undoDelete') })).toBeNull());
    await screen.findByText(t('error.generic'));
    expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
  });

  test('SCR-027 reminder undo with a lost answer shows the error; its retry reuses the undo id', async () => {
    const { strength } = workout();
    const calls = watch(strength, 'setReminderDeleted');
    const { user } = renderStrength({ route: '/antrenamente/activ', strength });
    await openSheet(user, 'exercise.reminder');
    const sheet = await dialog(t('reminder.title', { exercise: NAME }));
    await user.type(sheet.getByRole('textbox', { name: t('reminder.text') }), 'Spatele drept');
    await user.click(sheet.getByRole('button', { name: t('action.save') }));
    await closed();
    await openSheet(user, 'exercise.reminder');
    await user.click(
      (await dialog(t('reminder.title', { exercise: NAME }))).getByRole('button', { name: t('reminder.remove') }),
    );
    await closed();
    calls.lose();
    await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await unconfirmed();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await screen.findByText(t('reminder.cue', { text: 'Spatele drept' }));
    expect(calls.ids).toHaveLength(3);
    expect(calls.ids[2]).toBe(calls.ids[1]);
    expect(calls.ids[1]).not.toBe(calls.ids[0]);
  });

  test('SCR-026 rest timer: the retry reuses the id', async () => {
    const { strength } = workout();
    const calls = watch(strength, 'setRestTimer');
    const { user } = renderStrength({ route: '/antrenamente/activ', strength });
    await openSheet(user, 'exercise.restTimer');
    const sheet = await dialog(t('timer.title', { exercise: NAME }));
    await user.click(sheet.getByRole('checkbox', { name: t('timer.enable') }));
    await user.type(sheet.getByRole('textbox', { name: t('timer.minutes') }), '1');
    await user.type(sheet.getByRole('textbox', { name: t('timer.seconds') }), '30');
    calls.lose();
    await user.click(sheet.getByRole('button', { name: t('action.save') }));
    await unconfirmed();
    await user.click(sheet.getByRole('button', { name: t('action.save') }));
    await closed();
    expect(calls.ids).toHaveLength(2);
    expect(calls.ids[1]).toBe(calls.ids[0]);
    expect(strength.timerList).toMatchObject([{ enabled: true, durationSeconds: 90, revision: 1 }]);
  });

  test('SCR-025 plates: calculating again after an unsaved equipment reuses the id', async () => {
    const { strength } = workout();
    const calls = watch(strength, 'saveEquipment');
    const { user } = renderStrength({ route: '/antrenamente/activ', strength });
    await user.click(await screen.findByRole('button', { name: rowName('active.addSet') }));
    await user.click(await screen.findByRole('button', { name: t('active.plates') }));
    const sheet = await dialog(t('plates.title'));
    await user.click(sheet.getByRole('radio', { name: 'kg' }));
    await user.type(sheet.getByRole('textbox', { name: t('plates.bar') }), '20');
    await user.click(sheet.getByRole('button', { name: t('plates.addPair') }));
    await user.type(sheet.getByRole('textbox', { name: t('plates.pairMass') }), '5');
    await user.type(sheet.getByRole('textbox', { name: t('plates.pairCount') }), '1');
    const target = sheet.getByRole('textbox', { name: t('plates.target') });
    await user.clear(target);
    await user.type(target, '30');
    await user.click(sheet.getByRole('radio', { name: t('plates.collarsNo') }));
    calls.lose();
    await user.click(sheet.getByRole('button', { name: t('plates.calculate') }));
    await sheet.findByText(t('plates.inventoryNotSaved'));
    await user.click(sheet.getByRole('button', { name: t('plates.calculate') }));
    await waitFor(() => expect(sheet.queryByText(t('plates.inventoryNotSaved'))).toBeNull());
    await waitFor(() => expect(strength.saved).toMatchObject({ barMass: '20', revision: 1 }));
    expect(calls.ids).toHaveLength(2);
    expect(calls.ids[1]).toBe(calls.ids[0]);
  });
});
