// A second press on "Start workout" while the first draft is being made starts nothing: no "resume or discard" question
// about the draft the first press made.
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeStrength } from '../fakes/strength.ts';
import { appPath, renderStrength, resetStrength } from './strength-render.tsx';
import '../modules/strength.ts';

afterEach(resetStrength);

test('a double press on start opens the workout once and asks nothing', async () => {
  renderStrength({ route: '/antrenamente', strength: fakeStrength() });
  const start = await screen.findByRole('button', { name: t('journal.startWorkout') });
  const before = window.history.length;
  fireEvent.click(start);
  fireEvent.click(start);
  await waitFor(() => expect(appPath()).toBe('/antrenamente/activ'));
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(window.history.length).toBe(before + 1);
});
