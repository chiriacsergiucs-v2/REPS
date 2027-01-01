// SCR-011 fasting section (F-092; screens.md; ui-tests.md §3): UIAC-SCR011-09, -10 and -11 at 390 and 1280 px with the
// in-memory food `data/` fake, T-258 (start, elapsed, end, duration) and T-259 (second start, end before start, stale
// revision). Durations only: no target, protocol or advice text (D-478).
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { wallClock, type IanaZone, type Instant } from '@reps/shared/time';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/food.ts';

const ROUTE = '/mancare/2026-12-08';
const NOW = '2026-12-08T10:00:00.000Z';
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone as IanaZone;
const elapsed = (h: number, m: number) => t('food.fasting.elapsed', { h: String(h), m: String(m) });
const localInput = (iso: string) => {
  const wall = wallClock(iso as Instant, ZONE);
  return `${wall.date}T${wall.time}`;
};

afterEach(() => {
  vi.restoreAllMocks();
});

const seedFast = (food: ReturnType<typeof fakeFood>, id: string, startedAt: string, endedAt: string | null) =>
  food.fasts.set(id, {
    id: id as Uuid,
    clientId: OWNER,
    startedAt: startedAt as Instant,
    endedAt: endedAt as Instant | null,
    revision: 1,
  });

const FAST_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe.each(WIDTHS)('SCR-011 fasting at %i px', (width) => {
  test('UIAC-SCR011-09 T-258 "Începe postul" starts a fast and shows its elapsed time; no target is offered', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    expect(await screen.findByText(t('food.fasting.empty'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('food.fasting.start') }));
    expect(await screen.findByRole('button', { name: t('food.fasting.end') })).toBeTruthy();
    expect(screen.getByText(elapsed(0, 0))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('food.fasting.start') })).toBeNull();
    expect([...food.fasts.values()]).toMatchObject([{ startedAt: NOW, endedAt: null, revision: 1 }]);
    expectHeadingOutline();
  });

  test('T-258 an open fast started earlier shows the elapsed hours and minutes from its stored start', async () => {
    const food = fakeFood();
    seedFast(food, FAST_A, '2026-12-08T07:55:00.000Z', null);
    renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    expect(await screen.findByText(elapsed(2, 5))).toBeTruthy();
  });

  test('UIAC-SCR011-10 T-258 "Încheie postul" stores the end, shows the duration in hours and minutes and offers a new start', async () => {
    const food = fakeFood();
    seedFast(food, FAST_A, '2026-12-07T18:00:00.000Z', null);
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(elapsed(16, 0));
    await user.click(screen.getByRole('button', { name: t('food.fasting.end') }));
    expect(await screen.findByRole('button', { name: t('food.fasting.start') })).toBeTruthy();
    expect(screen.getByText(new RegExp(`${elapsed(16, 0)}$`))).toBeTruthy();
    expect(food.fasts.get(FAST_A)).toMatchObject({ endedAt: NOW, revision: 2 });
  });

  test('UIAC-SCR011-09 T-259 a second start while one is open shows "Ai deja un post început." and stores nothing', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.fasting.empty'));
    // Another tab started a fast after this screen loaded.
    seedFast(food, FAST_A, '2026-12-08T08:00:00.000Z', null);
    await user.click(screen.getByRole('button', { name: t('food.fasting.start') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.fasting.alreadyOpen'));
    expect(food.fasts.size).toBe(1);
    expect(food.fasts.get(FAST_A)).toMatchObject({ endedAt: null, revision: 1 });
    expect(await screen.findByRole('button', { name: t('food.fasting.end') })).toBeTruthy();
  });

  test('T-259 an end before the start shows its typed error and the fast is unchanged', async () => {
    const food = fakeFood();
    seedFast(food, FAST_A, '2026-12-08T12:00:00.000Z', null); // starts after "now"
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: t('food.fasting.end') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.fasting.endBeforeStart'));
    expect(food.fasts.get(FAST_A)).toMatchObject({ endedAt: null, revision: 1 });
  });

  test('UIAC-SCR011-11 T-258 correcting the start of a finished fast stores it and recomputes the duration', async () => {
    const food = fakeFood();
    seedFast(food, FAST_A, '2026-12-07T20:00:00.000Z', '2026-12-08T08:00:00.000Z');
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(new RegExp(`${elapsed(12, 0)}$`));
    await user.click(screen.getByRole('button', { name: rowName('food.fasting.menu') }));
    await user.click(screen.getByRole('menuitem', { name: t('food.fasting.edit') }));
    fireEvent.change(screen.getByLabelText(t('food.fasting.startedAt')), {
      target: { value: localInput('2026-12-07T19:00:00.000Z') },
    });
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    expect(await screen.findByText(new RegExp(`${elapsed(13, 0)}$`))).toBeTruthy();
    expect(food.fasts.get(FAST_A)).toMatchObject({ startedAt: '2026-12-07T19:00:00.000Z', revision: 2 });
  });

  test('a date step with an unsaved fasting edit asks before the input is lost (UI audit T6)', async () => {
    const food = fakeFood();
    seedFast(food, FAST_A, '2026-12-07T20:00:00.000Z', '2026-12-08T08:00:00.000Z');
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: rowName('food.fasting.menu') }));
    await user.click(screen.getByRole('menuitem', { name: t('food.fasting.edit') }));
    fireEvent.change(screen.getByLabelText(t('food.fasting.startedAt')), {
      target: { value: localInput('2026-12-07T21:00:00.000Z') },
    });
    await user.click(screen.getByRole('button', { name: t('date.prevDay') }));
    expect(await screen.findByRole('alertdialog', { name: t('dialog.discard.title') })).toBeTruthy();
    expect(screen.getByLabelText(t('food.fasting.startedAt'))).toBeTruthy();
  });

  test('UIAC-SCR011-11 T-259 a revision on a stale revision shows the conflict text and keeps the stored values', async () => {
    const food = fakeFood();
    seedFast(food, FAST_A, '2026-12-07T20:00:00.000Z', '2026-12-08T08:00:00.000Z');
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(new RegExp(`${elapsed(12, 0)}$`));
    await user.click(screen.getByRole('button', { name: rowName('food.fasting.menu') }));
    await user.click(screen.getByRole('menuitem', { name: t('food.fasting.edit') }));
    // Changed elsewhere while the form is open.
    const stored = food.fasts.get(FAST_A);
    if (!stored) throw new Error('seeded fast missing');
    food.fasts.set(FAST_A, {
      ...stored,
      endedAt: '2026-12-08T09:00:00.000Z' as Instant,
      revision: 2,
    });
    fireEvent.change(screen.getByLabelText(t('food.fasting.startedAt')), {
      target: { value: localInput('2026-12-07T19:00:00.000Z') },
    });
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(t('conflict.title'));
    expect(food.fasts.get(FAST_A)).toMatchObject({ startedAt: '2026-12-07T20:00:00.000Z', revision: 2 });
  });

  test('T-259 an end earlier than the start in the correction form is refused and nothing changes', async () => {
    const food = fakeFood();
    seedFast(food, FAST_A, '2026-12-07T20:00:00.000Z', '2026-12-08T08:00:00.000Z');
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(new RegExp(`${elapsed(12, 0)}$`));
    await user.click(screen.getByRole('button', { name: rowName('food.fasting.menu') }));
    await user.click(screen.getByRole('menuitem', { name: t('food.fasting.edit') }));
    fireEvent.change(screen.getByLabelText(t('food.fasting.endedAt')), {
      target: { value: localInput('2026-12-07T19:00:00.000Z') },
    });
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    const form = (await screen.findByLabelText(t('food.fasting.startedAt'))).closest('.food__edit') as HTMLElement;
    expect(await within(form).findByText(t('food.fasting.endBeforeStart'))).toBeTruthy();
    expect(within(form).getByLabelText(t('food.fasting.endedAt')).getAttribute('aria-invalid')).toBe('true');
    expect(food.fasts.get(FAST_A)).toMatchObject({ endedAt: '2026-12-08T08:00:00.000Z', revision: 1 });
  });
});
