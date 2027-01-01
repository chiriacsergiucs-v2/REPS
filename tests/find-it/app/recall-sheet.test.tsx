// Recall sheet (Task 222, F-121; RecallGate, RecallSheet, recallDue) at 390 and 1280 px: the sheet shows on open when
// never dismissed or when today has reached `recallDismissedUntil`, and not otherwise; it shows last week's food and
// strength parts, and only when that week has data (owner decision 2026-12-23); "Închide", the close button and Back dismiss through
// C-ID-16 once; "Vezi săptămâna" dismisses then opens SCR-063; an offline dismissal closes the sheet with the not-saved
// toast; a failed read shows nothing; the sheet has a focus trap, keyboard and screen-reader path (T-191). Every name
// below is looked up through `t()`, so a text outside the key table would not be found. The week views are replaced at
// the domain index, as in scr-063-weekly.test.tsx. The sheet opens over SCR-002 (`/cont`): over the journal (`/jurnal`)
// axe reports landmark-unique, because the sheet's "Mâncare" and "Antrenamente" regions repeat the journal's names.
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { href } from '../../../apps/web/src/app/router.tsx';
import { fakeIdentity, type FakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/recall.ts';
import '../modules/home.ts';
import '../modules/identity.ts';
import '../modules/weekly.ts';

const reads = vi.hoisted(() => ({
  food: { getWeekTotals: vi.fn() },
  strength: { getWeekSummary: vi.fn() },
}));
vi.mock('@reps/domain-food', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodWeekReads: reads.food,
}));
vi.mock('@reps/domain-strength', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  strengthWeekReads: reads.strength,
}));

const LAST_WEEK = '2026-11-30' as CivilDate; // the clock of renderApp is Tuesday 2026-12-08
const TODAY = '2026-12-08' as CivilDate;

beforeEach(() => {
  reads.food.getWeekTotals
    .mockReset()
    .mockImplementation(async (week: CivilDate) =>
      ok({ weekStart: week, lines: [{ unit: 'kcal', totalUnrounded: '9400' as Decimal, entryCount: 31 }] }),
    );
  reads.strength.getWeekSummary
    .mockReset()
    .mockImplementation(async (week: CivilDate) =>
      ok({ weekStart: week, sessionCount: 4, setCount: 40, repCount: 320 }),
    );
});
afterEach(() => vi.restoreAllMocks());

function open(width: 390 | 1280, identity: FakeIdentity, route = '/cont') {
  return renderApp({ route, width, account: CLIENT, data: { identity } });
}
const sheet = () => screen.findByRole('dialog', { name: t('recall.title') });
const dismissals = (identity: FakeIdentity) => identity.calls.filter((c) => c === 'dismissRecall');

describe.each(WIDTHS)('Recall sheet at %i px', (width) => {
  test('never dismissed: the sheet shows last week food and strength parts and the one-month note', async () => {
    const identity = fakeIdentity();
    identity.recall = null;
    open(width, identity);
    const dialog = await sheet();
    expect(await within(dialog).findByText(/Energie înregistrată 9\.400 kcal · 31 de intrări/)).toBeTruthy();
    expect(within(dialog).getByText('4 antrenamente')).toBeTruthy();
    expect(within(dialog).getByText('40 de seturi')).toBeTruthy();
    expect(within(dialog).getByText('320 de repetări')).toBeTruthy();
    expect(within(dialog).getByText(t('recall.note'))).toBeTruthy();
    expect(within(dialog).getByText(/Săptămâna trecută, 30 nov\. – 6 dec\. 2026\./)).toBeTruthy();
    expect(reads.food.getWeekTotals).toHaveBeenCalledWith(LAST_WEEK);
    expect(reads.strength.getWeekSummary).toHaveBeenCalledWith(LAST_WEEK);
    expect(dismissals(identity)).toHaveLength(0);
  });

  test('today has reached recallDismissedUntil: the sheet shows', async () => {
    const identity = fakeIdentity();
    identity.recall = { recallDismissedUntil: TODAY, revision: 2 };
    open(width, identity);
    expect(await sheet()).toBeTruthy();
  });

  test('today before recallDismissedUntil: no sheet', async () => {
    const identity = fakeIdentity();
    identity.recall = { recallDismissedUntil: '2026-12-09' as CivilDate, revision: 2 };
    open(width, identity);
    await waitFor(() => expect(identity.calls).toContain('getRecallState'));
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(reads.food.getWeekTotals).not.toHaveBeenCalled();
  });

  test('a week with no data: no sheet, and nothing is dismissed (owner decision 2026-12-23)', async () => {
    reads.food.getWeekTotals.mockImplementation(async (week: CivilDate) => ok({ weekStart: week, lines: [] }));
    reads.strength.getWeekSummary.mockImplementation(async () => ok(null));
    const identity = fakeIdentity();
    identity.recall = null;
    open(width, identity);
    await waitFor(() => expect(reads.strength.getWeekSummary).toHaveBeenCalled());
    await screen.findByRole('heading', { level: 1 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(dismissals(identity)).toHaveLength(0);
  });

  test('a week with only workouts shows the sheet, with the empty state for food', async () => {
    reads.food.getWeekTotals.mockImplementation(async (week: CivilDate) => ok({ weekStart: week, lines: [] }));
    const identity = fakeIdentity();
    identity.recall = null;
    open(width, identity);
    const dialog = await sheet();
    expect(within(dialog).getByText(t('weekly.food.empty'))).toBeTruthy();
    expect(within(dialog).getByText('4 antrenamente')).toBeTruthy();
  });

  test('a failed read of the state shows nothing', async () => {
    const identity: FakeIdentity = { ...fakeIdentity(), getRecallState: async () => err({ kind: 'offline' }) };
    open(width, identity);
    await screen.findByRole('heading', { level: 1 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('"Închide" dismisses through C-ID-16 once, with today as the date, and the sheet closes', async () => {
    const identity = fakeIdentity();
    identity.recall = null;
    const { user } = open(width, identity);
    const dialog = await sheet();
    const buttons = within(dialog).getAllByRole('button', { name: t('recall.dismiss') });
    await user.click(buttons[buttons.length - 1] as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(identity.recallDismissals).toEqual([TODAY]);
    expect((identity.recall as { recallDismissedUntil: string } | null)?.recallDismissedUntil).toBe('2027-01-07');
  });

  test('the close button dismisses once', async () => {
    const identity = fakeIdentity();
    identity.recall = null;
    const { user } = open(width, identity);
    const dialog = await sheet();
    await user.click(within(dialog).getAllByRole('button', { name: t('action.close') })[0] as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(identity.recallDismissals).toEqual([TODAY]);
  });

  test('Back dismisses once', async () => {
    const identity = fakeIdentity();
    identity.recall = null;
    open(width, identity);
    await sheet();
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(identity.recallDismissals).toEqual([TODAY]);
  });

  test('"Vezi săptămâna" dismisses then opens SCR-063', async () => {
    const identity = fakeIdentity();
    identity.recall = null;
    const { user } = open(width, identity);
    const dialog = await sheet();
    await user.click(within(dialog).getByRole('button', { name: t('recall.open') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('weekly.title') })).toBeTruthy();
    expect(window.location.pathname).toBe(href('/saptamana'));
    expect(identity.recallDismissals).toEqual([TODAY]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('an offline dismissal closes the sheet with the not-saved toast', async () => {
    const base = fakeIdentity();
    base.recall = null;
    const identity: FakeIdentity = { ...base, dismissRecall: async () => err({ kind: 'offline' }) };
    const { user } = open(width, identity);
    const dialog = await sheet();
    const buttons = within(dialog).getAllByRole('button', { name: t('recall.dismiss') });
    await user.click(buttons[buttons.length - 1] as HTMLElement);
    expect(await screen.findByText(t('recall.notSaved'))).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('T-191 the sheet is a named modal dialog; focus starts inside, Tab stays inside, Escape dismisses once', async () => {
    const identity = fakeIdentity();
    identity.recall = null;
    const { user } = open(width, identity);
    const dialog = await sheet();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(within(dialog).getByRole('heading', { level: 2, name: t('recall.title') })).toBeTruthy();
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    for (let step = 0; step < 6; step += 1) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(identity.recallDismissals).toEqual([TODAY]);
  });
});
