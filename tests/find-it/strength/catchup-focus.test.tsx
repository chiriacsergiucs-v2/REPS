// A11y focus wiring per screen (test-gaps "A11y focus"): the active workout (SCR-021), the session (SCR-022) and the
// activity screen (SCR-062). After a delete, open, close or confirm the focus lands on the named control, never the page.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { ActivityServer } from '@reps/domain-strength/data';
import type { ActivityEntry } from '@reps/domain-strength/model';
import { addSet, newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import { tActivity } from '../../../packages/i18n/src/ro-activity.ts';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(async () => {
  await resetStrength();
});

function startDraft(strength: FakeStrength, reps: number[]) {
  const squat = strength.seedExercise('Genuflexiuni');
  let draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  reps.forEach((n, i) => {
    draft = addSet(draft, {
      id: `eeeeeeee-0000-4000-8000-00000000010${i}` as Uuid,
      exerciseId: squat.id,
      exerciseName: squat.name,
      loadValue: '80' as Decimal,
      loadUnit: 'kg',
      reps: n,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    });
  });
  strength.draft = draft;
}

const focused = (element: () => HTMLElement) => waitFor(() => expect(document.activeElement).toBe(element()));

describe('SCR-021 focus', () => {
  const open = (strength: FakeStrength) => renderStrength({ route: '/antrenamente/activ', strength });

  test('deleting a set moves the focus to the next row, and deleting the last one to the heading', async () => {
    const strength = fakeStrength();
    startDraft(strength, [5, 6]);
    const { user } = open(strength);
    await user.click((await screen.findAllByRole('button', { name: rowName('active.deleteSet') }))[0] as HTMLElement);
    await waitFor(() => expect(screen.queryByText('80 kg × 5')).toBeNull());
    // The next row's first control: the effort button (F-050) comes before edit and delete.
    await waitFor(() => expect(screen.getAllByRole('button', { name: rowName('active.deleteSet') })).toHaveLength(1));
    await focused(() => screen.getAllByRole('button', { name: /^Efort/ })[0] as HTMLElement);
    await user.click(screen.getByRole('button', { name: rowName('active.deleteSet') }));
    await focused(() => screen.getByRole('heading', { level: 1, name: t('active.title') }));
  });

  test.each([
    [
      'a touch screen',
      390,
      () => screen.getByRole('region', { name: t('active.setForm', { exercise: 'Genuflexiuni' }) }),
    ],
    ['a mouse', 1280, () => screen.getByRole('textbox', { name: t('set.load') })],
  ] as const)(
    '"Adaugă set" on %s focuses the form or its load field; closing the edit dialog returns to its opener',
    async (_name, width, target) => {
      const strength = fakeStrength();
      startDraft(strength, [5]);
      const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
      await user.click(await screen.findByRole('button', { name: rowName('active.addSet') }));
      await focused(target);
      const edit = screen.getByRole('button', { name: rowName('active.editSet') });
      await user.click(edit);
      const dialog = await screen.findByRole('dialog', { name: t('active.editSet') });
      await user.click(within(dialog).getByRole('button', { name: t('action.close') }));
      await focused(() => edit);
    },
  );
});

describe('SCR-022 focus', () => {
  function seeded() {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: row, load: '30', unit: 'kg', reps: 8 },
        { exercise: row, load: '30', unit: 'kg', reps: 10 },
      ],
    });
    return { strength, route: `/antrenamente/sesiune/${session.id}` };
  }

  test('a confirmed set delete moves the focus to the next set', async () => {
    const { strength, route } = seeded();
    const { user } = renderStrength({ route, strength });
    await user.click((await screen.findAllByRole('button', { name: rowName('active.deleteSet') }))[0] as HTMLElement);
    const confirm = await screen.findByRole('alertdialog', { name: t('active.deleteSet') });
    await user.click(within(confirm).getByRole('button', { name: t('action.delete') }));
    await waitFor(() => expect(screen.queryByText('30 kg × 8')).toBeNull());
    await focused(() => screen.getByRole('button', { name: rowName('active.editSet') }));
  });

  test('deleting the session and undoing it focus the heading of the view shown', async () => {
    const { strength, route } = seeded();
    const { user } = renderStrength({ route, strength });
    await user.click(await screen.findByRole('button', { name: t('session.delete') }));
    const confirm = await screen.findByRole('alertdialog', { name: t('session.delete') });
    await user.click(within(confirm).getByRole('button', { name: t('action.delete') }));
    await focused(() => screen.getByRole('heading', { level: 1, name: t('session.deleted') }));
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    await focused(() => screen.getByRole('heading', { level: 1, name: t('session.title', { date: '7 dec. 2026' }) }));
  });
});

/** The reads and the delete that the focus paths need; nothing else is called. */
function activityServer(seed: ActivityEntry[]): ActivityServer {
  const rows = new Map(seed.map((e) => [e.id, e]));
  const refused = async () => err({ kind: 'offline' as const });
  return {
    logActivity: refused,
    reviseActivity: refused,
    async setActivityDeleted({ activityId, deleted }) {
      const current = rows.get(activityId);
      if (!current) return err({ kind: 'not_found' });
      const next = {
        ...current,
        revision: current.revision + 1,
        deletedAt: deleted ? ('2026-12-08T10:00:00.000Z' as Instant) : null,
      };
      rows.set(activityId, next);
      return ok(next);
    },
    async listActivities() {
      return ok([...rows.values()].filter((r) => r.deletedAt === null));
    },
  };
}

const activity = (n: number, kind: string): ActivityEntry => ({
  id: `cccccccc-0000-4000-8000-00000000000${n}` as Uuid,
  clientId: CLIENT.id as AccountId,
  revision: 1,
  deletedAt: null,
  activityDate: '2026-12-08' as CivilDate,
  kind,
  durationSeconds: 1800,
  distanceM: null,
  steps: null,
  note: null,
});

describe('SCR-062 focus', () => {
  const open = () =>
    renderStrength({
      route: '/antrenamente/activitate',
      strength: fakeStrength(),
      data: { activity: activityServer([activity(1, 'Mers'), activity(2, 'Înot')]) },
    });
  const edit = (kind: string) =>
    screen.getByRole('button', { name: t('a11y.itemAction', { action: t('action.edit'), item: kind }) });
  const add = () => screen.getByRole('button', { name: tActivity('activity.add') });

  test('opening the form focuses its first field; cancelling the form returns to the button that opened it', async () => {
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: tActivity('activity.add') }));
    await focused(() => screen.getByLabelText(tActivity('activity.field.kind')));
    await user.click(screen.getByRole('button', { name: t('action.cancel') }));
    await focused(add);
    await user.click(edit('Înot'));
    await focused(() => screen.getByLabelText(tActivity('activity.field.kind')));
    await user.click(screen.getByRole('button', { name: t('action.cancel') }));
    await focused(() => edit('Înot'));
  });

  test('a delete moves the focus to the next row, and the last delete to "Adaugă"', async () => {
    const { user } = open();
    const remove = async (kind: string) => {
      await user.click(
        await screen.findByRole('button', {
          name: t('a11y.itemAction', { action: t('action.delete'), item: kind }),
        }),
      );
      await user.click(await screen.findByRole('button', { name: tActivity('activity.deleteConfirm') }));
    };
    await remove('Mers');
    await waitFor(() => expect(screen.queryByText('Mers')).toBeNull());
    await focused(() => edit('Înot'));
    await new Promise((resolve) => setTimeout(resolve, 30));
    await remove('Înot');
    await waitFor(() => expect(screen.queryByText('Înot')).toBeNull());
    await focused(add);
  });
});
