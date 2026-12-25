// Row 35 (Task 792): a connectivity flip does not reload the workout draft. Row 93 (Task 880): a failed history page
// keeps what is shown and Retry loads it; the start card links the newest session with an unread note, and SCR-070 reads
// the note counts, both six at a time. (The blocked reassign confirm is also in
// tests/find-it/strength/scr-070-reassign.test.tsx.)
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { addSet, newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { pluralText } from '../../../apps/web/src/domains/strength/ui/shared.tsx';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import { tReassign } from '@reps/i18n/reassign';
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
    expect(await screen.findByText(t('banner.offline'))).toBeTruthy();
    await flip(true);
    await waitFor(() => expect(screen.queryByText(t('banner.offline'))).toBeNull());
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
      // The history's own pages; the Training First widgets above it (ADR-053) read one session or a date range.
      if (from === null && limit !== undefined && limit > 1) limits.push(limit);
      if (failing) return err({ kind: 'offline' });
      const all = await list(from, to);
      return all.ok ? { ok: true, value: all.value.slice(0, limit) } : all;
    };
    const { user } = renderStrength({ route: '/antrenamente', width, strength });
    await waitFor(() => expect(historyRows()).toHaveLength(20));
    // The widgets above the history (ADR-053) read first, so only the history's next page fails.
    await screen.findByRole('region', { name: tWidgets('widgets.note.title') });
    await waitFor(() => expect(screen.queryAllByText(t('state.loading'))).toEqual([]));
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
    // The history's own button: each Training First widget above it (ADR-053) offers its own retry.
    const retry = await waitFor(() => {
      const own = screen
        .getAllByRole('button', { name: t('action.retry') })
        .find((button) => !button.closest('.dashboard-grid'));
      expect(own).toBeTruthy();
      return own as HTMLElement;
    });
    expect(screen.queryByText(t('workouts.empty'))).toBeNull();
    failing = false;
    await user.click(retry);
    await waitFor(() => expect(historyRows()).toHaveLength(1));
    expect(screen.queryAllByRole('alert').filter((a) => !a.closest('.dashboard-grid'))).toEqual([]);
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

  // Nine sessions: the newest has no note, so the card reads the eight unread ones, six and then two.
  const unreadWorld = () => {
    const strength = fakeStrength();
    const exercise = strength.seedExercise('Ramat cu bara');
    const sessions = Array.from({ length: 9 }, (_, i) =>
      strength.seedSession({ date: `2026-12-0${i + 1}`, sets: [{ exercise, load: '30', unit: 'kg', reps: 8 }] }),
    );
    const unread = sessions.slice(0, 8);
    const coaching = fakeCoaching({ me: CLIENT.id, role: 'client' });
    // The newest unread session is the last note, so it falls in the second batch.
    coaching.notes.push(...unread.map((s) => note({ sessionId: s.id })));
    return { strength, coaching, unread };
  };

  test.each([
    ['the newest unread session is in the second batch', false, 7],
    ['a failed read in the second batch leaves that session out', true, 6],
  ] as const)('SCR-010 more than six unread sessions: %s', async (_name, fail, linked) => {
    const { strength, coaching, unread } = unreadWorld();
    const get = strength.getSession.bind(strength);
    const read: Uuid[] = [];
    let running = 0;
    let most = 0;
    strength.getSession = async (sessionId) => {
      read.push(sessionId);
      most = Math.max(most, (running += 1));
      await Promise.resolve();
      running -= 1;
      return fail && sessionId === unread[7]?.id ? err({ kind: 'offline' }) : get(sessionId);
    };
    renderStrength({ route: '/jurnal', width, strength, data: { coaching } });
    const link = await screen.findByRole('link', { name: t('journal.newNote') });
    expect(link.getAttribute('href')).toBe(href(`/antrenamente/sesiune/${unread[linked]?.id}`));
    expect(read).toEqual(unread.map((s) => s.id));
    expect(most).toBe(6);
  });

  const openPreview = async () => {
    const strength = fakeStrength();
    const wrong = strength.seedExercise('Genuflexiuni');
    strength.seedExercise('Ramat cu bara');
    const coaching = fakeCoaching({ me: CLIENT.id, role: 'client' });
    // Session n (1..8 December) carries n notes.
    for (let n = 1; n <= 8; n += 1) {
      const session = strength.seedSession({
        date: `2026-12-0${n}`,
        sets: [{ exercise: wrong, load: '30', unit: 'kg', reps: 8 }],
      });
      for (let i = 0; i < n; i += 1) coaching.notes.push(note({ sessionId: session.id }));
    }
    const rendered = () =>
      renderStrength({
        route: `/antrenamente/exercitiu/${wrong.id}/muta-seturi`,
        width,
        strength,
        data: { coaching },
      });
    const show = async ({ user }: ReturnType<typeof rendered>) => {
      for (const box of await screen.findAllByRole('checkbox')) await user.click(box);
      await user.click(screen.getByRole('radio', { name: 'Ramat cu bara' }));
      await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.preview') }));
    };
    return { coaching, rendered, show };
  };
  const noteLine = (n: number) =>
    pluralText(tReassign('strength.reassign.notesItem', { date: `${n} dec.`, n: String(n) }), n);

  test('SCR-070 the note counts of more than six sessions are all shown', async () => {
    const { rendered, show } = await openPreview();
    await show(rendered());
    expect(await screen.findByText(tReassign('strength.reassign.notesIntro'))).toBeTruthy();
    for (let n = 1; n <= 8; n += 1) expect(screen.getByText(noteLine(n))).toBeTruthy();
  });

  test('SCR-070 a failed note read in the second batch shows no partial counts and blocks the confirm', async () => {
    const { coaching, rendered, show } = await openPreview();
    const list = coaching.listSessionNotes.bind(coaching);
    let reads = 0;
    coaching.listSessionNotes = async (input) => ((reads += 1) === 7 ? err({ kind: 'offline' }) : list(input));
    const view = rendered();
    await show(view);
    expect((await screen.findByRole('alert')).textContent).toBe(tReassign('strength.reassign.notesFailed'));
    expect(screen.queryByText(noteLine(8))).toBeNull();
    const confirm = screen.getByRole('button', { name: tReassign('strength.reassign.confirm') });
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    await view.user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(noteLine(1))).toBeTruthy();
    expect(screen.getByText(noteLine(8))).toBeTruthy();
  });
});
