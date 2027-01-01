// Row 35 (Task 792): a connectivity flip does not reload the workout draft. Row 93 (Task 880): a failed history page
// keeps what is shown and Retry loads it; the start card links the newest session with an unread note from list reads, and
// SCR-070 reads the note counts in one call. (The blocked reassign confirm is also in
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
import '../modules/strength.ts';
import '../modules/strength-slots.ts';
import '../modules/home.ts';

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
    await waitFor(() => expect(historyRows()).toHaveLength(10));
    // The widgets below the history (ADR-053) read first, so only the history's next page fails.
    await screen.findByRole('region', { name: tWidgets('widgets.note.title') });
    await waitFor(() => expect(screen.queryAllByText(t('state.loading'))).toEqual([]));
    failing = true;
    await user.click(screen.getByRole('button', { name: t('workouts.loadMore') }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', t('error.generic'));
    expect(historyRows()).toHaveLength(10);
    failing = false;
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(historyRows()).toHaveLength(20));
    expect(limits).toEqual([11, 21, 21]);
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

  /** `count` sessions on consecutive days, with a note on those picked; records the whole-list reads of the card. */
  const noteWorld = (count: number, unread: (index: number) => boolean) => {
    const strength = fakeStrength();
    const exercise = strength.seedExercise('Ramat cu bara');
    const sessions = Array.from({ length: count }, (_, i) =>
      strength.seedSession({
        date: `2026-11-${String(i + 1).padStart(2, '0')}`,
        sets: [{ exercise, load: '30', unit: 'kg', reps: 8 }],
      }),
    );
    const coaching = fakeCoaching({ me: CLIENT.id, role: 'client' });
    coaching.notes.push(...sessions.filter((_, i) => unread(i)).map((s) => note({ sessionId: s.id })));
    return { strength, coaching, sessions };
  };
  const noteLink = async () => (await screen.findByRole('link', { name: t('journal.newNote') })).getAttribute('href');

  test.each([
    ['among the newest twenty', 25, 10, [20]],
    ['older than the newest twenty', 25, 2, [20, undefined]],
  ] as const)('SCR-010 the card links the newest unread session %s from list reads', async (_n, count, at, reads) => {
    const { strength, coaching, sessions } = noteWorld(count, (i) => i <= at);
    const list = strength.listSessions.bind(strength);
    const limits: (number | undefined)[] = [];
    strength.listSessions = async (from, to, limit) => {
      if (from === null && (limit === 20 || limit === undefined)) limits.push(limit);
      const all = await list(from, to);
      return all.ok ? { ok: true, value: all.value.slice(0, limit) } : all;
    };
    const get = vi.spyOn(strength, 'getSession');
    renderStrength({ route: '/jurnal', width, strength, data: { coaching } });
    expect(await noteLink()).toBe(href(`/antrenamente/sesiune/${sessions[at]?.id}`));
    expect(limits).toEqual(reads);
    expect(get).not.toHaveBeenCalled();
  });

  test('SCR-010 with nothing unread the card reads no list for a note', async () => {
    const { strength, coaching } = noteWorld(3, () => false);
    const list = vi.spyOn(strength, 'listSessions');
    const unread = vi.spyOn(coaching, 'listUnreadNotes');
    renderStrength({ route: '/jurnal', width, strength, data: { coaching } });
    await waitFor(() => expect(unread).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryAllByText(t('state.loading'))).toEqual([]));
    expect(list.mock.calls.filter((c) => c[2] === 20)).toEqual([]);
    expect(screen.queryByRole('link', { name: t('journal.newNote') })).toBeNull();
  });

  test('SCR-010 a failed list read for the unread session shows no note link', async () => {
    const { strength, coaching } = noteWorld(3, (i) => i === 0);
    const list = strength.listSessions.bind(strength);
    let failed = 0;
    strength.listSessions = async (from, to, limit) => {
      if (limit === 20) {
        failed += 1;
        return err({ kind: 'offline' });
      }
      return list(from, to);
    };
    renderStrength({ route: '/jurnal', width, strength, data: { coaching } });
    await waitFor(() => expect(failed).toBeGreaterThan(0));
    expect(screen.queryByRole('link', { name: t('journal.newNote') })).toBeNull();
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

  test('SCR-070 the note counts of eight sessions are all shown', async () => {
    const { rendered, show } = await openPreview();
    await show(rendered());
    expect(await screen.findByText(tReassign('strength.reassign.notesIntro'))).toBeTruthy();
    for (let n = 1; n <= 8; n += 1) expect(screen.getByText(noteLine(n))).toBeTruthy();
  });

  test('SCR-070 a failed note count shows no counts, blocks the confirm, and Retry reads again', async () => {
    const { coaching, rendered, show } = await openPreview();
    const read = coaching.countSessionNotes.bind(coaching);
    let reads = 0;
    coaching.countSessionNotes = async (input) => ((reads += 1) === 1 ? err({ kind: 'offline' }) : read(input));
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
