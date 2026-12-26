// UI audit B4 (DC-3, IU-2, IM-7; #512): one solid (primary) button per screen, quiet widgets in edit mode and on the
// workouts screen, and a secondary save while a conflict asks. A button or a link styled as the main action counts.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { ActivityServer } from '@reps/domain-strength/data';
import type { ActivityEntry } from '@reps/domain-strength/model';
import { newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { fakeFood } from '../fakes/food.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, ZONE } from '../strength/strength-render.tsx';
import { rowName } from '../../row-name.ts';

afterEach(resetStrength);

/** The names of the solid buttons and links now on the screen. */
const solid = (): string[] =>
  [...screen.queryAllByRole('button'), ...screen.queryAllByRole('link')]
    .filter((element) => element.classList.contains('btn--primary'))
    .map((element) => element.textContent ?? '');

/** An activity server holding one entry, which another device has changed: every revise is stale. */
function staleActivity(): ActivityServer {
  const entry = {
    id: 'cccccccc-0000-4000-8000-000000000001' as Uuid,
    clientId: CLIENT.id,
    revision: 1,
    deletedAt: null,
    activityDate: '2026-12-08',
    kind: 'Mers',
    durationSeconds: 1800,
    distanceM: null,
    steps: null,
    note: null,
  } as unknown as ActivityEntry;
  return {
    listActivities: async () => ok([entry]),
    reviseActivity: async () => err({ kind: 'stale_revision', currentRevision: 2, current: { ...entry, revision: 2 } }),
  } as unknown as ActivityServer;
}

describe.each(WIDTHS)('one solid button at %i px', (width) => {
  test('the client home has one, and still one in edit mode', async () => {
    const { user } = renderApp({ route: '/jurnal', width, account: CLIENT, data: { food: fakeFood() } });
    const edit = await screen.findByRole('button', { name: t('dashboard.edit') });
    await waitFor(() => expect(solid()).toHaveLength(1));
    await user.click(edit);
    await screen.findByRole('button', { name: tWidgets('dashboard.done') });
    await waitFor(() => expect(solid()).toEqual([tWidgets('dashboard.done')]));
  });

  test('the workouts screen has one, with the dashboard under the history', async () => {
    renderStrength({ route: '/antrenamente', width, strength: fakeStrength() });
    await screen.findByRole('button', { name: t('journal.startWorkout') });
    await waitFor(() => expect(solid()).toEqual([t('journal.startWorkout')]));
  });

  test('the workouts screen with a running draft has one', async () => {
    const strength = fakeStrength();
    await strength.saveDraft(
      newDraft({
        sessionId: 'dddddddd-0000-4000-8000-000000000001' as Uuid,
        accountId: CLIENT.id,
        now: '2026-12-08T09:00:00.000Z' as Instant,
        zone: ZONE,
      }),
    );
    renderStrength({ route: '/antrenamente', width, strength });
    await screen.findByRole('link', { name: t('journal.resumeWorkout') });
    expect(solid()).toHaveLength(1);
  });

  test('a session in conflict: only the reapply choice is solid', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }],
    });
    const { user } = renderStrength({
      route: `/antrenamente/sesiune/${session.id as Uuid}`,
      width,
      strength,
    });
    await screen.findByRole('heading', { level: 1 });
    const stored = strength.sessions.get(session.id);
    if (stored) stored.revision = 5;
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t('active.editSet')}`) }));
    const dialog = await screen.findByRole('dialog', { name: t('active.editSet') });
    await user.click(within(dialog).getByRole('button', { name: t('action.saveChanges') }));
    await screen.findByText(t('conflict.title'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(solid()).toEqual([t('conflict.reapply')]);
  });

  const isSecondary = (name: string) =>
    expect(screen.getByRole('button', { name }).classList.contains('btn--secondary')).toBe(true);

  test('an energy-only edit in conflict: save turns secondary', async () => {
    const food = fakeFood();
    const entry = food.seed({
      journalDate: '2026-12-08',
      energyValue: '500',
      route: 'energy_only',
      basis: 'whole_portion',
    });
    const { user } = renderApp({
      route: `/mancare/intrare/${entry.id}/editeaza`,
      width,
      account: CLIENT,
      data: { food },
    });
    await screen.findByRole('textbox', { name: t('food.energy.value') });
    expect(solid()).toEqual([t('action.saveChanges')]);
    food.entries.set(entry.id, { ...entry, revision: 2 });
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    await screen.findByText(t('conflict.title'));
    isSecondary(t('action.saveChanges'));
    expect(solid()).toEqual([t('conflict.reapply')]);
  });

  test('a label entry edit in conflict: save turns secondary', async () => {
    const food = fakeFood();
    const entry = food.seed({
      journalDate: '2026-12-08',
      energyValue: '90',
      labelEnergyValue: '60' as never,
      basis: 'per_100_g',
      portionQuantity: '150' as never,
      portionMeasure: 'g',
    });
    const { user } = renderApp({
      route: `/mancare/intrare/${entry.id}/editeaza`,
      width,
      account: CLIENT,
      data: { food },
    });
    const portion = await screen.findByRole('textbox', { name: t('food.form.portion') });
    await waitFor(() => expect((portion as HTMLInputElement).value).toBe('150'));
    expect(solid()).toEqual([t('action.saveChanges')]);
    food.entries.set(entry.id, { ...entry, revision: 2 });
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    await screen.findByText(t('conflict.title'));
    isSecondary(t('action.saveChanges'));
    expect(solid()).toEqual([t('conflict.reapply')]);
  });

  test('an activity edit in conflict: save turns secondary', async () => {
    const { user } = renderStrength({
      route: '/antrenamente/activitate',
      width,
      strength: fakeStrength(),
      data: { activity: staleActivity() },
    });
    await user.click(await screen.findByRole('button', { name: rowName('action.edit') }));
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    await screen.findByText(t('conflict.title'));
    isSecondary(t('action.saveChanges'));
    expect(solid()).toEqual([t('conflict.reapply')]);
  });
});
