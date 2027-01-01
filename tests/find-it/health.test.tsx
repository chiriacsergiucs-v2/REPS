// Task 365 (cycle screen and the trainer's read) through the real app, with the health adapter replaced by an in-memory
// fake. Role and Romanian text queries only, at phone and desktop width.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tHealth } from '@reps/i18n/health';
import type { HealthData } from '@reps/domain-health/data';
import type { CycleConsent } from '@reps/domain-health/model';
import { ok } from '@reps/shared/result';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from './setup.tsx';
import './modules/health.ts';
import './modules/consent.ts';

const health = vi.hoisted(() => ({ data: {} as Record<string, ReturnType<typeof vi.fn>> }));
vi.mock('@reps/domain-health', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  healthData: new Proxy({}, { get: (_t, name: string) => health.data[name] }),
}));

const given: CycleConsent = {
  id: 'aa000000-0000-4000-8000-000000000001' as never,
  textVersion: 'ro-2026-12-30',
  givenAt: '2026-12-01T10:00:00.000Z' as never,
  withdrawnAt: null,
};

function fake(consent: CycleConsent | null) {
  const done = () => vi.fn(async () => ok({}));
  health.data = {
    getConsent: vi.fn(async () => ok(consent)),
    giveConsent: done(),
    withdrawConsent: done(),
    listEntries: vi.fn(async () => ok([])),
    saveEntry: done(),
    deleteEntry: done(),
    deleteAll: done(),
    estimate: vi.fn(async () => ok(null)),
    listShares: vi.fn(async () => ok([])),
    setSharing: done(),
    trainerCycle: vi.fn(async () => ok(null)),
  } satisfies Record<keyof HealthData, unknown>;
  return health.data;
}

const find = (name: string) => screen.findByRole('button', { name });

beforeEach(() => fake(given));

describe.each(WIDTHS)('Task 365 at %i px', (width) => {
  const open = () => renderApp({ route: '/cont/ciclu', account: CLIENT, width });

  test('without a consent only the consent step shows, and nothing of the journal is read', async () => {
    const data = fake(null);
    const { user } = open();
    await user.click(await find(tHealth('health.consent.give')));
    await waitFor(() => expect(data.giveConsent).toHaveBeenCalledTimes(1));
    expect(data.listEntries).not.toHaveBeenCalled();
    expectHeadingOutline();
  });

  test('an empty day is refused and a day with a period start is saved as a new entry', async () => {
    const data = fake(given);
    const { user } = open();
    await user.click(await find(tHealth('health.entry.save')));
    expect(await screen.findByText(tHealth('health.entry.empty'))).toBeTruthy();
    expect(data.saveEntry).not.toHaveBeenCalled();
    await user.click(screen.getByRole('checkbox', { name: tHealth('health.entry.periodStart') }));
    await user.click(await find(tHealth('health.entry.save')));
    await waitFor(() => expect(data.saveEntry).toHaveBeenCalledTimes(1));
    expect(data.saveEntry?.mock.calls[0]?.[0]).toEqual({
      entry: {
        journalDate: '2026-12-08',
        periodStart: true,
        periodEnd: false,
        flow: null,
        symptoms: [],
        note: null,
      },
      baseRevision: 0,
    });
  });
});

describe('the entry date is applied on blur', () => {
  const entry = {
    id: 'ee000000-0000-4000-8000-000000000001' as never,
    journalDate: '2026-12-01' as never,
    periodStart: true,
    periodEnd: false,
    flow: null,
    symptoms: [],
    note: null,
    revision: 3,
  };

  async function typeDate() {
    const data = fake(given);
    data.listEntries = vi.fn(async () => ok([entry]));
    const { user } = renderApp({ route: '/cont/ciclu', account: CLIENT });
    const date = (await screen.findByLabelText(tHealth('health.entry.date'))) as HTMLInputElement;
    const started = screen.getByRole('checkbox', { name: tHealth('health.entry.periodStart') }) as HTMLInputElement;
    fireEvent.change(date, { target: { value: '2026-12-01' } });
    return { data, user, date, started };
  }

  test('a date still being typed loads nothing; leaving the field shows that day', async () => {
    const { date, started } = await typeDate();
    expect(date.value).toBe('2026-12-01');
    expect(started.checked).toBe(false);
    fireEvent.blur(date);
    expect(started.checked).toBe(true);
  });

  test('Enter in the field shows that day first and saves nothing', async () => {
    const { data, date, started } = await typeDate();
    fireEvent.submit(date.closest('form') as HTMLFormElement);
    expect(started.checked).toBe(true);
    expect(data.saveEntry).not.toHaveBeenCalled();
  });
});

describe.each(WIDTHS)('Task 365 history at %i px', (width) => {
  const entry = {
    id: 'ee000000-0000-4000-8000-000000000001' as never,
    journalDate: '2026-12-01' as never,
    periodStart: true,
    periodEnd: false,
    flow: null,
    symptoms: [],
    note: null,
    revision: 3,
  };
  const withEntry = () => {
    const data = fake(given);
    data.listEntries = vi.fn(async () => ok([entry]));
    return data;
  };
  const named = (action: string) => t('a11y.itemAction', { action, item: '1 decembrie 2026' });

  test('an entry is edited from its row and deleted after a yes', async () => {
    const data = withEntry();
    const { user } = renderApp({ route: '/cont/ciclu', account: CLIENT, width });
    await user.click(await find(named(tHealth('health.history.edit'))));
    const end = screen.getByRole('checkbox', { name: tHealth('health.entry.periodEnd') });
    await user.click(end);
    await user.click(await find(tHealth('health.entry.save')));
    await waitFor(() => expect(data.saveEntry).toHaveBeenCalledTimes(1));
    expect(data.saveEntry?.mock.calls[0]?.[0]).toMatchObject({ baseRevision: 3, entry: { periodEnd: true } });

    await user.click(await find(named(tHealth('health.history.delete'))));
    const dialog = await screen.findByRole('alertdialog');
    expect(data.deleteEntry).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: tHealth('health.history.delete') }));
    await waitFor(() => expect(data.deleteEntry).toHaveBeenCalledTimes(1));
    expect(data.deleteEntry?.mock.calls[0]?.[0]).toEqual({ entryId: entry.id, baseRevision: 3 });
  });

  test.each(['light', 'dark'] as const)('the consent step and the journal pass the scan, %s theme', async (theme) => {
    fake(null);
    const first = renderApp({ route: '/cont/ciclu', account: CLIENT, width, theme });
    await find(tHealth('health.consent.give'));
    expect(document.body).toBeAccessible();
    first.unmount();
    withEntry();
    renderApp({ route: '/cont/ciclu', account: CLIENT, width, theme });
    await find(named(tHealth('health.history.edit')));
    expect(document.body).toBeAccessible();
  });
});
