// Row 101 (Task 881), web half: the calendar reads again on a month change and never shows another month's marks, and
// only the latest tap on a day opens a session. The query bound is tests/domains/strength/calendar-read.test.ts.
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { ok } from '@reps/shared/result';
import type { CivilDate, CivilMonth } from '@reps/shared/time';
import type { CalendarDay } from '../../../apps/web/src/domains/strength/index.ts';
import { pluralText } from '../../../apps/web/src/domains/strength/ui/shared.tsx';
import { fakeStrength } from '../fakes/strength.ts';
import { renderStrength, resetStrength } from './strength-render.tsx';
import '../modules/strength.ts';

afterEach(resetStrength);

test('a month change reads the new month; a late answer for the old month is dropped', async () => {
  const strength = fakeStrength();
  const asked: CivilMonth[] = [];
  const answers = new Map<CivilMonth, (days: CalendarDay[]) => void>();
  strength.calendarDays = (month) =>
    new Promise((resolve) => {
      asked.push(month);
      answers.set(month, (days) => resolve(ok(days)));
    });
  const { user } = renderStrength({ route: '/antrenamente/calendar/2026-12', strength });
  await waitFor(() => expect(asked).toEqual(['2026-12']));
  await user.click(screen.getByRole('button', { name: t('date.prevMonth') }));
  await waitFor(() => expect(asked).toEqual(['2026-12', '2026-11']));
  await act(async () => answers.get('2026-12' as CivilMonth)?.([{ date: '2026-12-07' as CivilDate, sessionCount: 1 }]));
  expect(screen.queryByRole('table')).toBeNull();
  await act(async () => answers.get('2026-11' as CivilMonth)?.([{ date: '2026-11-07' as CivilDate, sessionCount: 1 }]));
  const marked = pluralText(t('calendar.dayCount', { date: '7 noiembrie', n: '1' }), 1);
  expect(screen.getByRole('button', { name: marked })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /decembrie/ })).toBeNull();
});

test('two taps on two days open only the later one, whichever answer comes first', async () => {
  const strength = fakeStrength();
  const exercise = strength.seedExercise('Ramat cu bara');
  const [first, second] = ['2026-12-01', '2026-12-03'].map((date) =>
    strength.seedSession({ date, sets: [{ exercise, load: '30', unit: 'kg', reps: 8 }] }),
  );
  const list = strength.listSessions.bind(strength);
  const held = new Map<string, () => void>();
  strength.listSessions = (from, to) =>
    new Promise((resolve) => held.set(String(from), () => void list(from, to).then(resolve)));
  const { user } = renderStrength({ route: '/antrenamente/calendar/2026-12', strength });
  const day = (n: number) =>
    screen.findByRole('button', {
      name: pluralText(t('calendar.dayCount', { date: `${n} decembrie`, n: '1' }), 1),
    });
  await user.click(await day(1));
  await user.click(await day(3));
  await act(async () => held.get('2026-12-01')?.());
  expect(window.location.pathname).not.toContain(first?.id);
  await act(async () => held.get('2026-12-03')?.());
  await waitFor(() => expect(window.location.pathname).toContain(second?.id));
});
