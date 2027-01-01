// SCR-043 Preparation note dialog and SCR-045 Client food day (trainer; screens.md; ui-tests.md §3): UIAC-SCR043-01,
// F-068 E2, UIAC-SCR045-01..04 and T-239 (day part) at 390 and 1280 px (WP-056, WP-036).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { WIDTHS } from '../setup.tsx';
import { clientRoute, LABEL, renderTrainer, resetCoaching, revoke, trainerWorld } from './coaching-render.tsx';
import '../modules/coaching.ts';
import '../modules/client-food.ts';

afterEach(resetCoaching);

describe.each(WIDTHS)('SCR-043 at %i px', (width) => {
  test('UIAC-SCR043-01 the dialog shows "Doar tu vezi asta." and "Salvează" is aria-disabled while empty', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: clientRoute(world), width });
    await user.click(await screen.findByRole('button', { name: t('prep.pin') }));
    const dialog = await screen.findByRole('dialog', { name: t('prep.heading') });
    expect(within(dialog).getByText(t('reminder.private'))).toBeTruthy();
    const save = within(dialog).getByRole('button', { name: t('action.save') });
    expect(save.getAttribute('aria-disabled')).toBe('true');
    await user.type(within(dialog).getByLabelText(t('prep.text')), 'Genunchi stâng sensibil');
    expect(save.getAttribute('aria-disabled')).not.toBe('true');
    await user.click(save);
    const aside = screen.getByRole('complementary', { name: t('prep.heading') });
    expect(await within(aside).findByText('Genunchi stâng sensibil')).toBeTruthy();
    // AC-F068-04: no publication event, and the client never reads the cue (the fake answers as the server does).
    expect(world.coaching.calls.filter((c) => c.name === 'savePreparationNote')).toHaveLength(1);
  });

  test('G-051 closing the dialog with unsaved text asks "Renunți la textul scris?"; an empty dialog closes at once', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: clientRoute(world), width });
    await user.click(await screen.findByRole('button', { name: t('prep.pin') }));
    let dialog = await screen.findByRole('dialog', { name: t('prep.heading') });
    await user.click(within(dialog).getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: t('prep.heading') })).toBeNull());
    await user.click(await screen.findByRole('button', { name: t('prep.pin') }));
    dialog = await screen.findByRole('dialog', { name: t('prep.heading') });
    await user.type(within(dialog).getByLabelText(t('prep.text')), 'Nescris');
    await user.click(within(dialog).getByRole('button', { name: t('action.cancel') }));
    const prompt = await screen.findByRole('alertdialog', { name: t('form.discardText') });
    await user.click(within(prompt).getByRole('button', { name: t('note.keepEditing') }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect((screen.getByLabelText(t('prep.text')) as HTMLTextAreaElement).value).toBe('Nescris');
    await user.click(
      within(screen.getByRole('dialog', { name: t('prep.heading') })).getByRole('button', { name: t('action.cancel') }),
    );
    await user.click(
      within(await screen.findByRole('alertdialog', { name: t('form.discardText') })).getByRole('button', {
        name: t('note.discardAction'),
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog', { name: t('prep.heading') })).toBeNull());
    expect(world.coaching.prep.size).toBe(0);
  });

  test('F-068 E2 a cue pinned elsewhere meanwhile: the typed text stays beside the current cue, no second cue', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: clientRoute(world), width });
    await user.click(await screen.findByRole('button', { name: t('prep.pin') }));
    const dialog = await screen.findByRole('dialog', { name: t('prep.heading') });
    world.coaching.prep.set(world.pair.relationshipId, {
      relationshipId: world.pair.relationshipId as Uuid,
      body: 'Cue de pe alt dispozitiv',
      updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
      revision: 1,
      hidden: false,
    });
    await user.type(within(dialog).getByLabelText(t('prep.text')), 'Cue nou');
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    expect(await within(dialog).findByText(t('conflict.title'))).toBeTruthy();
    expect(within(dialog).getByText('Cue de pe alt dispozitiv')).toBeTruthy();
    expect((within(dialog).getByLabelText(t('prep.text')) as HTMLTextAreaElement).value).toBe('Cue nou');
    expect(world.coaching.prep.size).toBe(1);
  });
});

describe.each(WIDTHS)('SCR-045 at %i px', (width) => {
  const day = (world: ReturnType<typeof trainerWorld>) => `${clientRoute(world)}/mancare/2026-12-08`;

  test('UIAC-SCR045-01 UIAC-SCR045-03 T-239 two entries in their own rows and units, no total or count', async () => {
    const world = trainerWorld();
    renderTrainer(world, { route: day(world), width });
    expect(await screen.findByRole('heading', { level: 1, name: t('tfood.title', { label: LABEL }) })).toBeTruthy();
    expect(await screen.findByText('Iaurt natural')).toBeTruthy();
    expect(screen.getByText('Gustare')).toBeTruthy();
    expect(screen.getByText(/90 kcal/)).toBeTruthy();
    expect(screen.getByText(/375 kJ/)).toBeTruthy();
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/Energie înregistrată|intrări|intrare|Total|total/);
  });

  test('UIAC-SCR045-02 workouts revoked, nutrition shared: the entries are shown', async () => {
    const world = trainerWorld();
    revoke(world, 'workouts');
    renderTrainer(world, { route: day(world), width });
    expect(await screen.findByText('Iaurt natural')).toBeTruthy();
  });

  test('nutrition not shared: the denied state and no entry request', async () => {
    const world = trainerWorld({ workouts: 'shared', nutrition: 'not_shared' });
    renderTrainer(world, { route: day(world), width });
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(world.reads.calls.filter((c) => c.name === 'getClientFoodDay')).toHaveLength(0);
  });
  // Audit P5-23: a typed trainer goal is unsaved input.
  test('a typed goal is asked about on reload; an untouched or saved form is not', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: day(world), width });
    const reloadAsked = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));
    const energy = await screen.findByRole('textbox', { name: t('food.goals.energy') });
    expect(reloadAsked()).toBe(false);
    await user.type(energy, '2200');
    expect(reloadAsked()).toBe(true);
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('button', { name: t('tfood.goal.save') }));
    await screen.findByText(t('tfood.goal.saved'));
    expect(reloadAsked()).toBe(false);
  });

  test('UIAC-SCR045-04 T-279 a trainer goal of 2200 kcal is saved while nutrition is shared; after revoke the save is denied and no goal shows', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: day(world), width });
    await screen.findByText('Iaurt natural');
    await user.type(await screen.findByRole('textbox', { name: t('food.goals.energy') }), '2200');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('button', { name: t('tfood.goal.save') }));
    expect(await screen.findByText(t('tfood.goal.saved'))).toBeTruthy();
    expect(world.reads.goals).toHaveLength(1);
    expect(world.reads.goals[0]).toMatchObject({ energy: { value: '2200', unit: 'kcal' } });
    expect(world.reads.goals[0]?.setBy).not.toBe(world.reads.goals[0]?.clientId);
    revoke(world, 'nutrition');
    await user.type(screen.getByRole('textbox', { name: t('food.goals.energy') }), '1');
    await user.click(screen.getByRole('button', { name: t('tfood.goal.save') }));
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(world.reads.goals).toHaveLength(1);
  });
});
