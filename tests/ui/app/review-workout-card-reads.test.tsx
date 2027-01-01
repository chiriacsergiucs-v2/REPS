// WorkoutStartCard (SCR-010): unread notes that answer before the session list do not start the 20-session search; the
// newest session is awaited first, so the list is not read twice.
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeCoaching, note } from '../../find-it/fakes/coaching.ts';
import { fakeStrength } from '../../find-it/fakes/strength.ts';
import { CLIENT } from '../../find-it/setup.tsx';
import { renderStrength, resetStrength } from '../../find-it/strength/strength-render.tsx';
import '../../find-it/modules/all.ts';
import '../../find-it/modules/strength.ts';

afterEach(async () => {
  await resetStrength();
});

test('no 20-session read while the session list is unanswered', async () => {
  const strength = fakeStrength();
  const exercise = strength.seedExercise('Ramat cu haltera');
  const newest = strength.seedSession({ date: '2026-12-08', sets: [{ exercise, load: '32', unit: 'kg', reps: 8 }] });
  const coaching = fakeCoaching({ me: CLIENT.id, role: 'client' });
  coaching.notes.push(note({ sessionId: newest.id }));

  const limits: (number | undefined)[] = [];
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const list = strength.listSessions.bind(strength);
  strength.listSessions = async (...args) => {
    limits.push(args[2]);
    if (args[2] === 1) await gate;
    return list(...args);
  };

  renderStrength({ route: '/jurnal', strength, data: { coaching } });
  await waitFor(() => expect(coaching.calls.some((c) => c.name === 'listUnreadNotes')).toBe(true));
  await waitFor(() => expect(limits).toContain(1));
  // Lets the unread answer reach the card and its effects run.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect(limits).not.toContain(20);

  await act(async () => release());
  expect(await screen.findByRole('link', { name: t('journal.newNote') })).toBeTruthy();
  expect(limits).not.toContain(20);
});
