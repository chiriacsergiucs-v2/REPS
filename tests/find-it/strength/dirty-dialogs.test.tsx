// Audit P5-23, the discard question of the dirty strength dialogs not covered elsewhere (rename is in
// dialog-operation-ids): reminder, rest timer, plates, session set edit and new training place.
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { Decimal } from '@reps/shared/decimal';
import type { IanaZone, Instant } from '@reps/shared/time';
import { addSet, newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/food.ts';
import '../modules/strength.ts';

vi.mock('../../../apps/web/src/domains/strength/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  backendEquipmentTags: { locations: async () => ok([]) },
}));

afterEach(resetStrength);

const NAME = 'Ramat cu bara';

/** Escape asks; "keep" leaves the dialog open with its input, "discard" closes it. */
async function asksThenDiscards(user: UserEvent, name: string, field: () => HTMLInputElement) {
  const value = field().value;
  field().focus();
  await user.keyboard('{Escape}');
  await user.click(await screen.findByRole('button', { name: t('dialog.discard.keep') }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(screen.getByRole('dialog', { name })).toBeTruthy();
  expect(field().value).toBe(value);
  field().focus();
  await user.keyboard('{Escape}');
  await user.click(await screen.findByRole('button', { name: t('dialog.discard.confirm') }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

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
  return renderStrength({ route: '/antrenamente/activ', strength });
}

const sheet = async (user: UserEvent, item: 'exercise.reminder' | 'exercise.restTimer', name: string) => {
  await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: NAME }) }));
  await user.click(screen.getByRole('menuitem', { name: t(item) }));
  return within(await screen.findByRole('dialog', { name }));
};
const textbox = (name: string) => () => screen.getByRole<HTMLInputElement>('textbox', { name });

describe('dirty strength dialogs ask before closing', () => {
  test('the exercise reminder', async () => {
    const { user } = workout();
    const name = t('reminder.title', { exercise: NAME });
    const dialog = await sheet(user, 'exercise.reminder', name);
    await user.type(dialog.getByRole('textbox', { name: t('reminder.text') }), 'Spatele drept');
    await asksThenDiscards(user, name, textbox(t('reminder.text')));
  });

  test('the rest timer', async () => {
    const { user } = workout();
    const name = t('timer.title', { exercise: NAME });
    const dialog = await sheet(user, 'exercise.restTimer', name);
    await user.type(dialog.getByRole('textbox', { name: t('timer.minutes') }), '2');
    await asksThenDiscards(user, name, textbox(t('timer.minutes')));
  });

  test('the plates calculator', async () => {
    const { user } = workout();
    await user.click(await screen.findByRole('button', { name: rowName('active.addSet') }));
    await user.click(await screen.findByRole('button', { name: t('active.plates') }));
    const dialog = within(await screen.findByRole('dialog', { name: t('plates.title') }));
    await user.type(dialog.getByRole('textbox', { name: t('plates.bar') }), '20');
    await asksThenDiscards(user, t('plates.title'), textbox(t('plates.bar')));
  });

  test('a set edited in a saved session', async () => {
    const strength = fakeStrength();
    const exercise = strength.seedExercise(NAME);
    const session = strength.seedSession({ date: '2026-12-07', sets: [{ exercise, load: '30', unit: 'kg', reps: 8 }] });
    const { user } = renderStrength({ route: `/antrenamente/sesiune/${session.id}`, strength });
    await user.click(await screen.findByRole('button', { name: rowName('active.editSet') }));
    const dialog = within(await screen.findByRole('dialog', { name: t('active.editSet') }));
    const reps = dialog.getByRole('textbox', { name: t('set.reps') });
    await user.clear(reps);
    await user.type(reps, '9');
    await asksThenDiscards(user, t('active.editSet'), textbox(t('set.reps')));
  });

  test('a typed training place is not lost by leaving the screen', async () => {
    const { user } = renderStrength({ route: '/antrenamente/locuri', strength: fakeStrength() });
    const field = await screen.findByRole<HTMLInputElement>('textbox', { name: tPlaces('strength.location.name') });
    await user.type(field, 'Parc');
    await user.click(screen.getByRole('link', { name: t('nav.food') }));
    await user.click(await screen.findByRole('button', { name: t('dialog.discard.keep') }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(field.value).toBe('Parc');
    await user.click(screen.getByRole('link', { name: t('nav.food') }));
    await user.click(await screen.findByRole('button', { name: t('dialog.discard.confirm') }));
    await waitFor(() => expect(screen.queryByRole('textbox', { name: tPlaces('strength.location.name') })).toBeNull());
  });
});
