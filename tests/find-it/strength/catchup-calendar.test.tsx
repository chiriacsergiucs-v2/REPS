// SCR-023 (audit 2026-12-24 P5-01, P5-07): a month step keeps the screen and the focus; a failed read says "offline"
// only when offline and can be retried; a truncated read offers no retry.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import { fakeStrength } from '../fakes/strength.ts';
import { renderStrength, resetStrength } from './strength-render.tsx';
import '../modules/strength.ts';

afterEach(async () => {
  await resetStrength();
});

const open = (strength = fakeStrength()) => renderStrength({ route: '/antrenamente/calendar/2026-12', strength });

describe('SCR-023 month steps and failed reads', () => {
  test('a month step leaves the step button focused and the heading in place', async () => {
    const { user } = open();
    await screen.findByRole('table');
    const heading = screen.getByRole('heading', { level: 1, name: t('calendar.title') });
    const previous = screen.getByRole('button', { name: t('date.prevMonth') });
    await user.click(previous);
    await waitFor(() => expect(window.location.pathname).toBe('/antrenamente/calendar/2026-11'));
    await screen.findByRole('table');
    expect(screen.getByRole('heading', { level: 1, name: t('calendar.title') })).toBe(heading);
    expect(document.activeElement).toBe(previous);
  });

  test.each([
    ['offline', 'calendar.offlineNotLoaded', 'calendar.loadFailed'],
    ['unconfirmed', 'calendar.loadFailed', 'calendar.offlineNotLoaded'],
  ] as const)('a %s failure has its own text and retry reads again', async (kind, shown, absent) => {
    const strength = fakeStrength();
    const read = strength.calendarDays;
    strength.calendarDays = async () => err({ kind });
    const { user } = open(strength);
    expect((await screen.findByRole('alert')).textContent).toContain(t(shown));
    expect(screen.queryByText(t(absent))).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    strength.calendarDays = read;
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('table')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('a truncated read says so and offers no retry', async () => {
    const strength = fakeStrength();
    strength.calendarDays = async () => err({ kind: 'truncated' });
    open(strength);
    expect((await screen.findByRole('alert')).textContent).toContain(t('state.truncated'));
    expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
  });
});
