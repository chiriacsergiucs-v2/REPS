// SCR-022 Session and SCR-023 Calendar (screens.md; ui-tests.md §3) at 390 and 1280 px with the in-memory strength
// fake: revise with the base revision and the conflict panel (BR-020), the last-set rule (D-347), delete with Undo
// (D-342) and the calendar marks (T-131, T-132, T-134). SCR-055 Export is in tests/find-it/transfer/scr-055.test.tsx.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { appPath, renderStrength, resetStrength, setOnline } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

describe.each(WIDTHS)('SCR-022 at %i px', (width) => {
  test('UIAC-SCR022-05 T-025 a correction 30 × 10 → 30 × 8 reads "30 kg × 8"; the set count is unchanged', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: row, load: '30', unit: 'kg', reps: 8 },
        { exercise: row, load: '30', unit: 'kg', reps: 10 },
      ],
    });
    const { user } = renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
    expect(
      await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '7 dec. 2026' }) }),
    ).toBeTruthy();
    expectHeadingOutline();
    await user.click(screen.getAllByRole('button', { name: rowName('active.editSet') })[1] as HTMLElement);
    const dialog = await screen.findByRole('dialog', { name: t('active.editSet') });
    const reps = within(dialog).getByRole('textbox', { name: t('set.reps') });
    await user.clear(reps);
    await user.type(reps, '8');
    await user.click(within(dialog).getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() => expect(screen.getAllByText('30 kg × 8')).toHaveLength(2));
    expect(screen.queryByText('30 kg × 10')).toBeNull();
    const stored = strength.sessions.get(session.id);
    expect(stored?.revision).toBe(2);
    expect(stored?.sets.map((s) => [s.position, s.reps])).toEqual([
      [1, 8],
      [2, 8],
    ]);
  });

  test('UIAC-SCR022-04 BR-020 a stale set edit shows "Valoarea actuală" and "Modificarea ta"; no extra set row', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: row, load: '30', unit: 'kg', reps: 8 },
        { exercise: row, load: '30', unit: 'kg', reps: 10 },
      ],
    });
    const { user } = renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
    await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '7 dec. 2026' }) });
    const stored = strength.sessions.get(session.id);
    if (stored) stored.revision = 5; // another device changed it
    await user.click(screen.getAllByRole('button', { name: rowName('active.editSet') })[1] as HTMLElement);
    const dialog = await screen.findByRole('dialog', { name: t('active.editSet') });
    const reps = within(dialog).getByRole('textbox', { name: t('set.reps') });
    await user.clear(reps);
    await user.type(reps, '9');
    await user.click(within(dialog).getByRole('button', { name: t('action.saveChanges') }));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    expect(screen.getByRole('heading', { name: t('conflict.current') })).toBeTruthy();
    expect(screen.getByRole('heading', { name: t('conflict.mine') })).toBeTruthy();
    expect(screen.getByRole('button', { name: t('conflict.reapply') })).toBeTruthy();
    expect(strength.sessions.get(session.id)?.sets).toHaveLength(2);
  });

  test('UIAC-SCR022-09 AC-F018-08 D-347 the last set is not deleted alone; UIAC-SCR022-10 T-220 the session is, with Undo', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }],
    });
    const { user } = renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
    await user.click(await screen.findByRole('button', { name: rowName('active.deleteSet') }));
    expect(await screen.findByText(t('session.lastSet'))).toBeTruthy();
    expect(strength.sessions.get(session.id)?.revision).toBe(1);
    expect(screen.getByText('30 kg × 8')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('session.delete') }));
    expect(await screen.findByText(t('session.deleteConfirm'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.delete') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('session.deleted') })).toBeTruthy();
    expect(strength.sessions.get(session.id)?.deletedAt).not.toBeNull();
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    expect(
      await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '7 dec. 2026' }) }),
    ).toBeTruthy();
    expect(strength.sessions.get(session.id)?.deletedAt).toBeNull();
  });

  test('UIAC-SCR022-10 a deleted session is no longer listed on SCR-020', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }],
    });
    const { user } = renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
    await user.click(await screen.findByRole('button', { name: t('session.delete') }));
    await user.click(screen.getByRole('button', { name: t('action.delete') }));
    await user.click(await screen.findByRole('link', { name: t('session.goToWorkouts') }));
    expect(await screen.findByText(t('workouts.empty'))).toBeTruthy();
  });

  test('UIAC-SCR022-07 a missing session says so and links to the workouts', async () => {
    const strength = fakeStrength();
    renderStrength({ route: '/antrenamente/sesiune/99999999-0000-4000-8000-000000000009', width, strength });
    expect(await screen.findByRole('heading', { level: 1, name: t('session.missing') })).toBeTruthy();
    expect(screen.getByRole('link', { name: t('session.goToWorkouts') })).toBeTruthy();
  });
});

describe.each(WIDTHS)('SCR-023 at %i px', (width) => {
  test('UIAC-SCR023-01 T-131 TV-028 two sessions on 7 Dec show "2"; tapping lists both', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const squat = strength.seedExercise('Genuflexiuni');
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }] });
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: squat, load: '60', unit: 'kg', reps: 5 }] });
    const { user } = renderStrength({ route: '/antrenamente/calendar/2026-12', width, strength });
    const day = await screen.findByRole('button', { name: '7 decembrie: 2 antrenamente' });
    expectHeadingOutline();
    await user.click(day);
    expect(await screen.findByRole('link', { name: /Ramat cu bara/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Genuflexiuni/ })).toBeTruthy();
  });

  test('UIAC-SCR023-02 T-132 a blank date says "Niciun antrenament înregistrat în această zi"', async () => {
    const strength = fakeStrength();
    const { user } = renderStrength({ route: '/antrenamente/calendar/2026-12', width, strength });
    expect(await screen.findByText(t('calendar.emptyMonth'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '8 decembrie' }));
    expect(await screen.findByText(t('calendar.noLogged'))).toBeTruthy();
  });

  test('UIAC-SCR023-04 T-135 the first column header is Monday ("luni")', async () => {
    renderStrength({ route: '/antrenamente/calendar/2026-12', width, strength: fakeStrength() });
    const headers = await screen.findAllByRole('columnheader');
    expect(headers[0]?.getAttribute('aria-label')).toBe('luni');
    expect(screen.getByRole('columnheader', { name: 'luni' })).toBeTruthy();
  });

  test('UIAC-SCR023-05 a date with exactly one session opens that session', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const session = strength.seedSession({
      date: '2026-12-05',
      sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }],
    });
    const { user } = renderStrength({ route: '/antrenamente/calendar/2026-12', width, strength });
    await user.click(await screen.findByRole('button', { name: '5 decembrie: 1 antrenament' }));
    await waitFor(() => expect(appPath()).toBe(href(`/antrenamente/sesiune/${session.id}`)));
  });

  test('AC-F045-03 T-133 a session whose date is edited moves to the new date on the grid', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }],
    });
    const first = renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
    const date = await screen.findByLabelText(t('active.date'));
    fireEvent.change(date, { target: { value: '2026-12-06' } });
    fireEvent.blur(date);
    await waitFor(() => expect(strength.sessions.get(session.id)?.sessionDate).toBe('2026-12-06'));
    first.unmount();
    renderStrength({ route: '/antrenamente/calendar/2026-12', width, strength });
    expect(await screen.findByRole('button', { name: '6 decembrie: 1 antrenament' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^7 decembrie: / })).toBeNull();
  });

  test('UIAC-SCR023-03 T-134 a draft dated today is not marked', async () => {
    const strength = fakeStrength();
    strength.draft = newDraft({
      accountId: CLIENT.id,
      sessionId: 'ffffffff-0000-4000-8000-000000000001' as Uuid,
      now: '2026-12-08T08:00:00.000Z' as Instant,
      zone: 'Europe/Bucharest' as IanaZone,
    });
    renderStrength({ route: '/antrenamente/calendar/2026-12', width, strength });
    expect(await screen.findByRole('button', { name: '8 decembrie' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /8 decembrie: / })).toBeNull();
  });

  test('RT-15 opens the current month', async () => {
    renderStrength({ route: '/antrenamente/calendar', width, strength: fakeStrength() });
    await waitFor(() => expect(appPath()).toBe(href('/antrenamente/calendar/2026-12')));
    expect(await screen.findByRole('heading', { level: 1, name: t('calendar.title') })).toBeTruthy();
  });
});
