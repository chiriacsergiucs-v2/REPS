// Row 35 (Task 792): a connectivity flip does not reload the workout draft. Row 93 (Task 880): a failed history page
// keeps what is shown and Retry loads it; the start card links the newest session with an unread note. (The blocked
// reassign confirm is tests/find-it/strength/scr-070-reassign.test.tsx.)
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { addSet, newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeCoaching, note } from '../fakes/coaching.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from './strength-render.tsx';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

const flip = (online: boolean) =>
  act(async () => {
    setOnline(online);
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });

const historyRows = () =>
  screen.queryAllByRole('link').filter((a) => (a.getAttribute('href') ?? '').includes('/sesiune/'));

describe.each(WIDTHS)('strength screens at %i px', (width) => {
  test('SCR-021 going offline and back reads the draft once', async () => {
    const strength = fakeStrength();
    const exercise = strength.seedExercise('Ramat cu bara');
    const draft = newDraft({
      accountId: CLIENT.id,
      sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
      now: '2026-12-08T08:00:00.000Z' as Instant,
      zone: 'Europe/Bucharest' as IanaZone,
    });
    strength.draft = addSet(draft, {
      id: 'eeeeeeee-0000-4000-8000-000000000002' as Uuid,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      loadValue: '30' as Decimal,
      loadUnit: 'kg',
      reps: 8,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    });
    const load = vi.spyOn(strength, 'loadDraft');
    renderStrength({ route: '/antrenamente/activ', width, strength });
    await screen.findByText(t('active.resumed'));
    expect(load).toHaveBeenCalledTimes(1);
    await flip(false);
    await flip(true);
    expect(load).toHaveBeenCalledTimes(1);
  });

  test('SCR-020 a failed next page keeps the history and "Încearcă din nou" loads that page', async () => {
    const strength = fakeStrength();
    const exercise = strength.seedExercise('Ramat cu bara');
    for (let i = 1; i <= 25; i += 1) {
      const date = `2026-11-${String(i).padStart(2, '0')}`;
      strength.seedSession({ date, sets: [{ exercise, load: '30', unit: 'kg', reps: 8 }] });
    }
    const list = strength.listSessions.bind(strength);
    let failing = false;
    const limits: (number | undefined)[] = [];
    strength.listSessions = async (from, to, limit) => {
      limits.push(limit);
      if (failing) return err({ kind: 'offline' });
      const all = await list(from, to);
      return all.ok ? { ok: true, value: all.value.slice(0, limit) } : all;
    };
    const { user } = renderStrength({ route: '/antrenamente', width, strength });
    await waitFor(() => expect(historyRows()).toHaveLength(20));
    failing = true;
    await user.click(screen.getByRole('button', { name: t('workouts.loadMore') }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', t('error.generic'));
    expect(historyRows()).toHaveLength(20);
    failing = false;
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(historyRows()).toHaveLength(25));
    expect(limits).toEqual([21, 41, 41]);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('SCR-020 a failed first page shows Retry, which loads the history', async () => {
    const strength = fakeStrength();
    const exercise = strength.seedExercise('Ramat cu bara');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise, load: '30', unit: 'kg', reps: 8 }] });
    const list = strength.listSessions.bind(strength);
    let failing = true;
    strength.listSessions = async (from, to) => (failing ? err({ kind: 'offline' }) : list(from, to));
    const { user } = renderStrength({ route: '/antrenamente', width, strength });
    const retry = await screen.findByRole('button', { name: t('action.retry') });
    expect(screen.queryByText(t('workouts.empty'))).toBeNull();
    failing = false;
    await user.click(retry);
    await waitFor(() => expect(historyRows()).toHaveLength(1));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('SCR-010 with two unread sessions the card links the newest one and reads only unread sessions', async () => {
    const strength = fakeStrength();
    const exercise = strength.seedExercise('Ramat cu bara');
    const [older, newer] = ['2026-12-01', '2026-12-03', '2026-12-08'].map((date) =>
      strength.seedSession({ date, sets: [{ exercise, load: '30', unit: 'kg', reps: 8 }] }),
    );
    const coaching = fakeCoaching({ me: CLIENT.id, role: 'client' });
    coaching.notes.push(note({ sessionId: older?.id as Uuid }), note({ sessionId: newer?.id as Uuid }));
    const read = vi.spyOn(strength, 'getSession');
    renderStrength({ route: '/jurnal', width, strength, data: { coaching } });
    const link = await screen.findByRole('link', { name: t('journal.newNote') });
    expect(link.getAttribute('href')).toBe(href(`/antrenamente/sesiune/${newer?.id}`));
    expect(read.mock.calls.map((c) => c[0]).sort()).toEqual([older?.id, newer?.id].sort());
  });
});
