// Rows 80 and 97 (Task 158, F-108; T-191, T-194..T-198, T-201, T-216): SCR-081 Training schedule with an in-memory
// ScheduleServer in place of the backend one. Day types persist across a reload, an override is set and removed, each
// ScheduleError has its typed message, the sheet works from the keyboard, and the route leaves with F-108.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tScheduleRemove } from '@reps/i18n/w2strength';
import { err, ok } from '@reps/shared/result';
import type { ScheduleDay, ScheduleError, ScheduleOverride } from '@reps/domain-strength/model';
import { expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import { fakeStrength } from '../fakes/strength.ts';
import '../modules/strength.ts';

const server = vi.hoisted(() => ({
  readWeekSchedule: vi.fn(),
  saveScheduleDay: vi.fn(),
  setScheduleOverride: vi.fn(),
  removeScheduleOverride: vi.fn(),
}));
vi.mock('../../../apps/web/src/domains/strength/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  backendScheduleServer: server,
}));

let days: ScheduleDay[];
let overrides: ScheduleOverride[];

beforeEach(() => {
  days = [];
  overrides = [];
  server.readWeekSchedule
    .mockReset()
    .mockImplementation(async (weekStart: string) =>
      ok({ weekStart, days: [...days], overrides: overrides.filter((o) => o.date >= weekStart) }),
    );
  server.saveScheduleDay.mockReset().mockImplementation(async ({ day, baseRevision }) => {
    const saved = { plannedRoutineId: null, ...day, revision: baseRevision + 1 } as ScheduleDay;
    days = [...days.filter((d) => d.weekday !== saved.weekday), saved];
    return ok(saved);
  });
  server.setScheduleOverride.mockReset().mockImplementation(async ({ override, baseRevision }) => {
    const saved = { detail: null, ...override, revision: baseRevision + 1 } as ScheduleOverride;
    overrides.push(saved);
    return ok(saved);
  });
  server.removeScheduleOverride.mockReset().mockImplementation(async ({ override }) => {
    overrides = overrides.filter((o) => !(o.date === override.date && o.action === override.action));
    return ok(override);
  });
});
afterEach(async () => {
  await resetStrength();
  vi.unstubAllGlobals();
});

const open = (width: 390 | 1280) => renderStrength({ route: '/antrenamente/program', width, strength: fakeStrength() });
const MONDAY = 'Luni';
// Weekdays are lowercase inside a sentence.
const IN_SENTENCE = 'luni';
const radioOf = (day: string, type: 'hard' | 'easy' | 'rest') =>
  within(
    screen.getByRole('radiogroup', { name: t('schedule.dayType.legend', { day: day.toLowerCase() }) }),
  ).getByRole<HTMLInputElement>('radio', { name: t(`schedule.dayType.${type}`) });
/** A day is one row; its type and its overrides are changed in the sheet the row opens. */
const dayRow = (day: string) => screen.getByRole('button', { name: new RegExp(`^${day} `) });
const findDayRow = (day: string) => screen.findByRole('button', { name: new RegExp(`^${day} `) });
const setMonday = (action: 'skip' | 'move') => {
  days = [{ weekday: 1, dayType: 'hard', plannedRoutineId: null, revision: 1 }];
  overrides = [{ date: '2026-12-07' as ScheduleOverride['date'], action, detail: null, revision: 1 }];
};
const saved = (text: string) =>
  waitFor(() => expect(screen.getAllByRole('status').map((s) => s.textContent)).toContain(text));

describe.each(WIDTHS)('SCR-081 at %i px', (width) => {
  test('hard, easy and rest are saved on their revision and are still set after a reload', async () => {
    const first = open(width);
    await screen.findByRole('heading', { level: 1, name: t('schedule.title') });
    await findDayRow(MONDAY);
    expectHeadingOutline();
    await first.user.click(dayRow(MONDAY));
    for (const type of ['hard', 'easy', 'rest'] as const) {
      await first.user.click(radioOf(MONDAY, type));
      await saved(t('schedule.saved'));
      await waitFor(() => expect(radioOf(MONDAY, type).checked).toBe(true));
    }
    expect(server.saveScheduleDay.mock.calls.map((c) => c[0].baseRevision)).toEqual([0, 1, 2]);
    cleanup();
    const second = open(width);
    await second.user.click(await findDayRow(MONDAY));
    await waitFor(() => expect(radioOf(MONDAY, 'rest').checked).toBe(true));
    await second.user.click(screen.getByRole('button', { name: t('action.close') }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(dayRow('Marți').textContent).not.toContain(t('schedule.dayType.rest'));
  });

  test('an override set from the sheet by keyboard is listed on its day', async () => {
    days = [{ weekday: 1, dayType: 'hard', plannedRoutineId: null, revision: 1 }];
    const { user } = open(width);
    (await findDayRow(MONDAY)).focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    within(dialog)
      .getByRole('radio', { name: t('schedule.action.skip') })
      .focus();
    await user.keyboard(' ');
    within(dialog)
      .getByRole('button', { name: t('schedule.sheet.save') })
      .focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(server.setScheduleOverride.mock.calls[0]?.[0]).toEqual({
      override: expect.objectContaining({ date: '2026-12-07', action: 'skip' }),
      baseRevision: 0,
    });
    await waitFor(() => expect(dayRow(MONDAY).textContent).toContain(t('schedule.status.skip')));
    await user.click(dayRow(MONDAY));
    const line = t('schedule.override.on', { day: MONDAY, status: t('schedule.status.skip').toLowerCase() });
    expect(await screen.findByText(line)).toBeTruthy();
  });

  test('removing an override moves focus to the day heading and announces it', async () => {
    setMonday('skip');
    const { user } = open(width);
    const name = tScheduleRemove('schedule.override.remove', { action: t('schedule.action.skip'), day: IN_SENTENCE });
    await user.click(await findDayRow(MONDAY));
    await user.click(await screen.findByRole('button', { name }));
    await saved(tScheduleRemove('schedule.override.removed'));
    expect(screen.queryByRole('button', { name })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 3, name: /^Luni/ }));
    expect(server.removeScheduleOverride.mock.calls[0]?.[0].baseRevision).toBe(1);
  });

  test('removing an override that is gone says so and shows the current week', async () => {
    setMonday('move');
    server.removeScheduleOverride.mockImplementation(async () => {
      overrides = [];
      return err({ kind: 'not_found' });
    });
    const { user } = open(width);
    const name = tScheduleRemove('schedule.override.remove', { action: t('schedule.action.move'), day: IN_SENTENCE });
    await user.click(await findDayRow(MONDAY));
    await user.click(await screen.findByRole('button', { name }));
    expect((await screen.findByRole('alert')).textContent).toBe(tScheduleRemove('schedule.error.gone'));
    expect(screen.queryByRole('button', { name })).toBeNull();
  });

  test.each<[ScheduleError | { kind: string }, string]>([
    [{ kind: 'invalid', field: 'weekday', code: 'out_of_range' }, t('schedule.error.weekday')],
    [{ kind: 'invalid', field: 'dayType', code: 'invalid' }, t('schedule.error.dayType')],
    [{ kind: 'invalid', field: 'date', code: 'invalid' }, t('schedule.error.date')],
    [{ kind: 'invalid', field: 'action', code: 'invalid' }, t('schedule.error.action')],
    [{ kind: 'invalid', field: 'detail', code: 'invalid' }, t('schedule.error.detail')],
    [{ kind: 'invalid', field: 'date', code: 'no_session' }, t('schedule.error.noSession')],
    [{ kind: 'stale_revision' }, t('schedule.error.stale')],
    [{ kind: 'operation_conflict' }, t('schedule.error.conflict')],
    [{ kind: 'offline' }, t('error.offlineWrite')],
    [{ kind: 'unconfirmed' }, t('state.unconfirmed')],
    [{ kind: 'invalid', field: 'baseRevision', code: 'invalid' }, t('error.generic')],
  ])('a refused day save %o shows its typed message and saves nothing', async (error, message) => {
    server.saveScheduleDay.mockImplementation(async () => err(error));
    const { user } = open(width);
    await user.click(await findDayRow(MONDAY));
    await user.click(radioOf(MONDAY, 'hard'));
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(radioOf(MONDAY, 'hard').checked).toBe(false);
  });

  test('a save that ends after a week change reloads the week on screen', async () => {
    let finish = (): void => undefined;
    server.saveScheduleDay.mockImplementation(
      ({ day }) =>
        new Promise((resolve) => {
          finish = () => resolve(ok({ plannedRoutineId: null, ...day, revision: 1 } as ScheduleDay));
        }),
    );
    const { user } = open(width);
    await user.click(await findDayRow(MONDAY));
    await user.click(radioOf(MONDAY, 'hard'));
    await user.click(screen.getByRole('button', { name: t('action.close') }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: t('schedule.weekNext') }));
    await findDayRow(MONDAY);
    const nextWeek = server.readWeekSchedule.mock.lastCall?.[0];
    const reads = server.readWeekSchedule.mock.calls.length;
    finish();
    await saved(t('schedule.saved'));
    expect(server.readWeekSchedule.mock.calls.slice(reads).map((c) => c[0])).toEqual([nextWeek]);
    expect(dayRow(MONDAY)).toBeTruthy();
  });

  test('a failed week read offers a retry that loads the week', async () => {
    server.readWeekSchedule.mockImplementationOnce(async () => err({ kind: 'offline' }));
    const { user } = open(width);
    expect(await screen.findByText(t('schedule.loadFailed'), { exact: false })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await findDayRow(MONDAY)).toBeTruthy();
  });
});

describe('T-201 the SCR-081 route (RT-72)', () => {
  test.each([
    [false, 'RT-72'],
    [true, null],
  ])('with F-108 off=%s the program path resolves to %s', async (off, id) => {
    vi.resetModules();
    if (off) vi.stubGlobal('__FEATURE_F_108__', false);
    const { ROUTES } = await import('../../../apps/web/src/app/routes.ts');
    expect(ROUTES.find((r) => r.pattern === '/antrenamente/program')?.id ?? null).toBe(id);
    vi.resetModules();
  });
});
