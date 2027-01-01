// Rows 31 and 52 (Task 782), web half: the history reads a page and one more, "more" reads the next page, the export
// screen reads no session; the exercise history, the reassign screen and the trainer's client screens ask only for
// what they show. The database half is supabase/tests/strength_bounded_reads.sql.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { clientRoute, renderTrainer, resetCoaching, sessionOn, trainerWorld } from '../coaching/coaching-render.tsx';
import { session } from '../fakes/coaching.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import '../modules/strength.ts';
import '../modules/coaching.ts';
import '../modules/transfer.ts';

afterEach(async () => {
  await resetStrength();
  await resetCoaching();
});

/** The fake ignores the limit; this cuts it as strength_list_sessions does and records each limit asked. */
function bounded(strength: FakeStrength): (number | undefined)[] {
  const limits: (number | undefined)[] = [];
  const list = strength.listSessions.bind(strength);
  strength.listSessions = async (from, to, limit) => {
    // The history's own pages; the Training First widgets above it (ADR-053) read one session or a date range.
    if (from === null && limit !== undefined && limit > 1) limits.push(limit);
    const all = await list(from, to);
    return all.ok && limit !== undefined ? { ok: true, value: all.value.slice(0, limit) } : all;
  };
  return limits;
}

function seeded(count: number) {
  const strength = fakeStrength();
  const exercise = strength.seedExercise('Ramat cu bara');
  for (let i = 0; i < count; i += 1) {
    const date = new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10);
    strength.seedSession({ date, sets: [{ exercise, load: '30', unit: 'kg', reps: 8 }] });
  }
  return { strength, exercise };
}

const historyRows = () =>
  screen.queryAllByRole('link').filter((a) => (a.getAttribute('href') ?? '').includes('/sesiune/'));

describe.each(WIDTHS)('bounded strength reads at %i px', (width) => {
  test('SCR-020 reads 11 and shows 10; "more" reads 21, then 31, shows the rest and then leaves', async () => {
    const { strength } = seeded(25);
    const limits = bounded(strength);
    const { user } = renderStrength({ route: '/antrenamente', width, strength });
    await waitFor(() => expect(historyRows()).toHaveLength(10));
    expect(limits).toEqual([11]);
    await user.click(screen.getByRole('button', { name: t('workouts.loadMore') }));
    await waitFor(() => expect(historyRows()).toHaveLength(20));
    await user.click(screen.getByRole('button', { name: t('workouts.loadMore') }));
    await waitFor(() => expect(historyRows()).toHaveLength(25));
    expect(limits).toEqual([11, 21, 31]);
    expect(screen.queryByRole('button', { name: t('workouts.loadMore') })).toBeNull();
  });

  test('SCR-055 the export screen reads no session before the download (ADR-044)', async () => {
    const { strength } = seeded(3);
    const read = vi.spyOn(strength, 'listSessions');
    renderStrength({ route: '/cont/export', width, strength, data: { transfer: fakeTransfer(strength) } });
    await screen.findByRole('button', { name: t('export.download') });
    expect(read).not.toHaveBeenCalled();
  });

  test.each([
    ['the exercise history', ''],
    ['the reassign screen', '/muta-seturi'],
  ])('%s passes the exercise id to the per-exercise read', async (_name, suffix) => {
    const { strength, exercise } = seeded(1);
    const read = vi.spyOn(strength, 'listExerciseSessions');
    const all = vi.spyOn(strength, 'listSessions');
    renderStrength({ route: `/antrenamente/exercitiu/${exercise.id}${suffix}`, width, strength });
    await waitFor(() => expect(read).toHaveBeenCalledWith(exercise.id as Uuid));
    expect(all).not.toHaveBeenCalled();
  });

  test('SCR-042 reads 21 client sessions, shows 20, and "more" reads 41', async () => {
    const world = trainerWorld();
    const read = vi.spyOn(world.reads.strength, 'listClientSessions');
    const clientId = world.pair.clientId;
    for (let i = 1; i <= 23; i += 1) {
      world.reads.sessions.push(
        session(clientId, { sessionDate: `2026-11-${String(i).padStart(2, '0')}` as CivilDate }),
      );
    }
    const { user } = renderTrainer(world, { route: clientRoute(world), width });
    const workouts = () =>
      within(screen.getByRole('heading', { level: 2, name: t('client.workouts') }).closest('section') as HTMLElement);
    await waitFor(() => expect(workouts().getAllByRole('link')).toHaveLength(20));
    expect(read).toHaveBeenLastCalledWith(clientId, { limit: 21 });
    await user.click(workouts().getByRole('button', { name: t('workouts.loadMore') }));
    await waitFor(() => expect(workouts().getAllByRole('link')).toHaveLength(25));
    expect(read).toHaveBeenLastCalledWith(clientId, { limit: 41 });
    expect(workouts().queryByRole('button', { name: t('workouts.loadMore') })).toBeNull();
  });

  test('SCR-044 compares through the previous-sessions read of that session, not the client history', async () => {
    const world = trainerWorld();
    const id = sessionOn(world, '2026-12-08').id;
    renderTrainer(world, { route: `${clientRoute(world)}/sesiune/${id}`, width });
    await screen.findByRole('heading', { level: 2, name: 'Ramat cu haltera' });
    const names = world.reads.calls.map((c) => c.name);
    expect(world.reads.calls.find((c) => c.name === 'listPreviousSessions')?.args).toEqual({ sessionId: id });
    expect(names).not.toContain('listClientSessions');
  });
});
