// The client's unread-note indicator (G-001, RV3-014, D-463, C-CH-13) at 390 and 1280 px with the in-memory strength
// and coaching fakes: "Notiță nouă" on the session rows of SCR-020, the "Notiță nouă de la antrenor" link on SCR-010,
// and its removal once the note's display is recorded (C-CH-04) by opening the session. The server half (unread until
// the note_displayed event, owner-only) is supabase/tests/coaching_notes.sql.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import { fakeCoaching, note } from '../fakes/coaching.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, expectHeadingOutline, WIDTHS, type Width } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/coaching.ts';
import '../modules/strength.ts';
import '../modules/strength-slots.ts';
import '../modules/home.ts';

afterEach(async () => {
  await resetStrength();
});

function seed(role: 'client' | 'trainer' = 'client') {
  const strength = fakeStrength();
  const row = strength.seedExercise('Ramat cu haltera');
  const older = strength.seedSession({
    date: '2026-12-01',
    sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }],
  });
  const newer = strength.seedSession({
    date: '2026-12-08',
    sets: [{ exercise: row, load: '32', unit: 'kg', reps: 8 }],
  });
  const coaching = fakeCoaching({ me: CLIENT.id, role });
  const unread = note({ sessionId: older.id });
  coaching.notes.push(unread);
  return { strength, coaching, older, newer, unread };
}

const rowOf = (name: RegExp) => screen.getByRole('link', { name }).closest('li') as HTMLElement;

describe.each(WIDTHS)('unread trainer notes at %i px', (width: Width) => {
  test('UIAC-SCR020 a session with an unread note carries "Notiță nouă"; the other does not', async () => {
    const { strength, coaching } = seed();
    renderStrength({ route: '/antrenamente', width, strength, data: { coaching } });
    await screen.findByText(t('note.new'));
    const rows = screen.getAllByRole('listitem');
    expect(rows.length).toBeGreaterThanOrEqual(2);
    const withTag = rows.filter((r) => within(r).queryByText(t('note.new')));
    expect(withTag).toHaveLength(1);
    expect(withTag[0]?.textContent).toContain('1 dec.');
    expect(coaching.calls.some((c) => c.name === 'listUnreadNotes')).toBe(true);
    expectHeadingOutline();
  });

  test('UIAC-SCR010 the journal hub links to the newest session with an unread note', async () => {
    const { strength, coaching, older } = seed();
    renderStrength({ route: '/jurnal', width, strength, data: { coaching } });
    const link = await screen.findByRole('link', { name: t('journal.newNote') });
    expect(link.getAttribute('href')).toBe(href(`/antrenamente/sesiune/${older.id}`));
  });

  test('opening the session records the display, so the indicator is gone on the next visit', async () => {
    const { strength, coaching, older, unread } = seed();
    renderStrength({ route: `/antrenamente/sesiune/${older.id}`, width, strength, data: { coaching } });
    await screen.findByRole('heading', { level: 2, name: t('session.notes') });
    await screen.findByText(unread.body);
    await waitFor(() => expect(coaching.displayed.has(unread.id)).toBe(true));
    cleanup();
    renderStrength({ route: '/antrenamente', width, strength, data: { coaching } });
    await screen.findAllByRole('listitem');
    await waitFor(() => expect(coaching.calls.filter((c) => c.name === 'listUnreadNotes')).toHaveLength(1));
    // Other list items render first: wait for the session's own row before reading it.
    await screen.findByRole('link', { name: /1 dec\./ }, { timeout: 5000 });
    expect(screen.queryByText(t('note.new'))).toBeNull();
    expect(rowOf(/1 dec\./)).toBeTruthy();
  });

  test('no unread note: no indicator on the list or on the hub', async () => {
    const { strength, coaching } = seed();
    coaching.notes.length = 0;
    renderStrength({ route: '/jurnal', width, strength, data: { coaching } });
    expect(await screen.findByText(/Ultimul:/)).toBeTruthy();
    expect(screen.queryByText(t('journal.newNote'))).toBeNull();
    expect(screen.queryByText(t('note.new'))).toBeNull();
  });

  test('a failed unread read shows no indicator and the screen still works', async () => {
    const { strength, coaching } = seed();
    coaching.answer.set('listUnreadNotes', err({ kind: 'offline' }));
    renderStrength({ route: '/antrenamente', width, strength, data: { coaching } });
    expect((await screen.findAllByRole('listitem')).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(t('note.new'))).toBeNull();
  });

  test('an account that is not the note recipient gets no indicator', async () => {
    const { strength, coaching } = seed('trainer');
    renderStrength({ route: '/antrenamente', width, strength, data: { coaching } });
    expect((await screen.findAllByRole('listitem')).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(t('note.new'))).toBeNull();
  });
});
