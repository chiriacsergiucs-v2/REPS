// Rows 52 and 93 (Tasks 782, 880): what the home widgets read. The trainer's "last session" widget reads one session,
// Estimated 1RM reads its exercise's sessions, and the repeat widget reads today again after a repeat.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import { Estimated1RM, RepeatRecent } from '../../../apps/web/src/app/dashboard/widgets-more.tsx';
import { ClientLastSession } from '../../../apps/web/src/app/dashboard/widgets-trainer.tsx';
import { RouterProvider } from '../../../apps/web/src/app/router.tsx';
import { defaultData } from '../../../apps/web/src/app/production-services.ts';
import { ServicesProvider, type AppData } from '../../../apps/web/src/app/services.tsx';
import { ToastProvider } from '../../../apps/web/src/ui-kit/index.ts';
import { TRAINER, trainerWorld } from '../coaching/coaching-render.tsx';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT } from '../setup.tsx';
import { ZONE } from '../strength/strength-render.tsx';
import '../modules/coaching.ts';
import '../modules/home.ts';

const NOW = '2026-12-08T10:00:00.000Z' as Instant;

// The widgets show dates in the device zone.
beforeAll(() => {
  vi.stubEnv('TZ', 'Europe/Bucharest');
});
afterAll(() => {
  vi.unstubAllEnvs();
});

test('ClientLastSession asks for one session of the pinned client', async () => {
  const world = trainerWorld();
  const read = vi.spyOn(world.reads.strength, 'listClientSessions');
  const data = { ...defaultData, consent: world.consent, strengthTrainer: world.reads.strength };
  render(
    <ServicesProvider value={{ now: () => NOW, account: TRAINER, data }}>
      <RouterProvider>
        <ClientLastSession relationshipId={world.pair.relationshipId} />
      </RouterProvider>
    </ServicesProvider>,
  );
  await screen.findByRole('link', { name: /8 dec/ });
  expect(read).toHaveBeenCalledTimes(1);
  expect(read).toHaveBeenCalledWith(world.pair.clientId, { limit: 1 });
});

const clientMount = (ui: ReactElement, over: Partial<AppData>) =>
  render(
    <ServicesProvider
      value={{ now: () => NOW, account: CLIENT, data: { ...defaultData, identity: fakeIdentity(), ...over } }}
    >
      <ToastProvider routeKey="test">
        <RouterProvider>{ui}</RouterProvider>
      </ToastProvider>
    </ServicesProvider>,
  );

test('Estimated 1RM passes the chosen exercise id to the per-exercise read (Task 782)', async () => {
  const strength = fakeStrength();
  const exercise = strength.seedExercise('Împins la piept');
  const read = vi.spyOn(strength, 'listExerciseSessions');
  clientMount(<Estimated1RM exerciseId={exercise.id} />, { strength, zone: ZONE });
  await screen.findByText(tWidgets('widgets.oneRm.none'));
  expect(read).toHaveBeenCalledWith(exercise.id);
});

test('Repeat a recent entry reads today again after a repeat (Task 880)', async () => {
  const food = fakeFood();
  food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: 'Iaurt' });
  const user = userEvent.setup();
  clientMount(<RepeatRecent />, { food, zone: ZONE });
  const reads = () => food.calls.filter((c) => c.name === 'getFoodDay').length;
  await user.click(await screen.findByRole('button', { name: tWidgets('widgets.repeat.action', { food: 'Iaurt' }) }));
  const dialog = await screen.findByRole('dialog');
  const field = within(dialog).getByLabelText(t('food.repeat.date'));
  await user.clear(field);
  await user.type(field, '2026-12-10');
  await user.click(within(dialog).getByRole('button', { name: t('food.repeat.add') }));
  expect(reads()).toBe(1);
  await user.click(within(dialog).getByRole('button', { name: t('food.repeat.confirm') }));
  await waitFor(() => expect(reads()).toBe(2));
});
