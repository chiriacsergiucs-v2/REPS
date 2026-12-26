// Batch t4: focus after the preparation note is saved and deleted (test-gaps "A11y focus"), and an unsent trainer note
// kept on a failed refetch and offline (audit B017, P1-26).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import {
  clientRoute,
  renderTrainer,
  resetCoaching,
  sessionOn,
  trainerWorld,
  type Trainer,
} from './coaching-render.tsx';

const setOnline = (online: boolean): void => {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
  act(() => void window.dispatchEvent(new Event(online ? 'online' : 'offline')));
};

afterEach(async () => {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true });
  await resetCoaching();
});

const heading = () => screen.getByRole('heading', { level: 2, name: t('prep.heading') });

describe('preparation note focus', () => {
  test('a saved pin moves focus to the panel heading', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: clientRoute(world) });
    await user.click(await screen.findByRole('button', { name: t('prep.pin') }));
    const dialog = await screen.findByRole('dialog', { name: t('prep.heading') });
    await user.type(within(dialog).getByLabelText(t('prep.text')), 'Genunchiul drept');
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('Genunchiul drept')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(heading()));
  });

  test('a confirmed delete moves focus to the panel heading', async () => {
    const world = trainerWorld();
    world.coaching.prep.set(world.pair.relationshipId, {
      relationshipId: world.pair.relationshipId,
      body: 'Genunchiul drept',
      updatedAt: '2026-12-08T10:00:00.000Z' as Instant,
      revision: 1,
      hidden: false,
    });
    const { user } = renderTrainer(world, { route: clientRoute(world) });
    await user.click(await screen.findByRole('button', { name: t('prep.delete') }));
    const confirm = await screen.findByRole('alertdialog', { name: t('prep.deleteConfirm') });
    await user.click(within(confirm).getByRole('button', { name: t('prep.delete') }));
    await waitFor(() => expect(screen.queryByText('Genunchiul drept')).toBeNull());
    await screen.findByRole('button', { name: t('prep.pin') });
    await waitFor(() => expect(document.activeElement).toBe(heading()));
  });
});

describe('unsent trainer note (SCR-044)', () => {
  const route = (world: Trainer) => `${clientRoute(world)}/sesiune/${sessionOn(world, '2026-12-08').id}`;
  const box = () => screen.getByLabelText<HTMLTextAreaElement>(t('note.label'));

  async function typed() {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: route(world) });
    await screen.findByText('30 kg × 10');
    await user.type(box(), 'Coatele aproape');
    return world;
  }

  test('a refetch that fails keeps the session and the typed text', async () => {
    const world = await typed();
    let refetches = 0;
    world.reads.strength.getClientSession = async () => {
      refetches += 1;
      return err({ kind: 'offline' });
    };
    fireEvent.focus(window);
    await waitFor(() => expect(refetches).toBe(1));
    await act(async () => undefined);
    expect(screen.getByText('30 kg × 10')).toBeTruthy();
    expect(box().value).toBe('Coatele aproape');
  });

  test('offline clears the session data and keeps the typed text; back online shows both', async () => {
    await typed();
    setOnline(false);
    expect(screen.getByText(t('client.offline'))).toBeTruthy();
    expect(screen.queryByText('30 kg × 10')).toBeNull();
    expect(box().value).toBe('Coatele aproape');
    setOnline(true);
    expect(await screen.findByText('30 kg × 10')).toBeTruthy();
    expect(box().value).toBe('Coatele aproape');
  });
});
