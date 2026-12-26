// Batch t4: closing a dirty strength dialog asks first and keeping keeps the input; an untouched one closes at once
// (audit P5-23): the rest timer and reminder dialogs of the active workout and the new training place dialog.
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import { ok } from '@reps/shared/result';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { newDraft, addSet } from '../../../apps/web/src/domains/strength/index.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';

vi.mock('../../../apps/web/src/domains/strength/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  backendEquipmentTags: { locations: async () => ok([]) },
}));

afterEach(resetStrength);

const NAME = 'Ramat cu bara';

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

const sheet = async (user: UserEvent, item: 'exercise.reminder' | 'exercise.restTimer') => {
  await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: NAME }) }));
  await user.click(screen.getByRole('menuitem', { name: t(item) }));
};
const places = async (user: UserEvent) =>
  user.click(await screen.findByRole('button', { name: tPlaces('strength.location.add') }));

const DIALOGS = [
  {
    name: 'rest timer',
    render: workout,
    open: (user: UserEvent) => sheet(user, 'exercise.restTimer'),
    title: () => t('timer.title', { exercise: NAME }),
  },
  {
    name: 'reminder',
    render: workout,
    open: (user: UserEvent) => sheet(user, 'exercise.reminder'),
    title: () => t('reminder.title', { exercise: NAME }),
  },
  {
    name: 'new place',
    render: () => renderStrength({ route: '/antrenamente/locuri', strength: fakeStrength() }),
    open: places,
    title: () => tPlaces('strength.location.add'),
  },
];

describe.each(DIALOGS)('the $name dialog', ({ render, open, title }) => {
  const dialog = () => screen.queryByRole('dialog', { name: title() });
  const prompt = () => screen.queryByRole('alertdialog', { name: t('dialog.discard.title') });
  const field = () => within(dialog() as HTMLElement).getAllByRole<HTMLInputElement>('textbox')[0] as HTMLInputElement;

  test('dirty: Escape asks; keeping stays with the input, discarding closes', async () => {
    const { user } = render();
    await open(user);
    await screen.findByRole('dialog', { name: title() });
    await user.type(field(), '2');
    await user.keyboard('{Escape}');
    await screen.findByRole('alertdialog', { name: t('dialog.discard.title') });
    await user.click(screen.getByRole('button', { name: t('dialog.discard.keep') }));
    await waitFor(() => expect(prompt()).toBeNull());
    expect(field().value).toBe('2');
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: t('dialog.discard.confirm') }));
    await waitFor(() => expect(dialog()).toBeNull());
  });

  test('clean: Escape closes with no question', async () => {
    const { user } = render();
    await open(user);
    await screen.findByRole('dialog', { name: title() });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(dialog()).toBeNull());
    expect(prompt()).toBeNull();
  });
});
