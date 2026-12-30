// Task 365 (cycle screen and the trainer's read) through the real app, with the health adapter replaced by an in-memory
// fake. Role and Romanian text queries only, at phone and desktop width.
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { tHealth } from '@reps/i18n/health';
import type { HealthData } from '@reps/domain-health/data';
import type { CycleConsent } from '@reps/domain-health/model';
import { ok } from '@reps/shared/result';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from './setup.tsx';

const health = vi.hoisted(() => ({ data: {} as Record<string, ReturnType<typeof vi.fn>> }));
vi.mock('../../apps/web/src/domains/health/index.ts', async (importOriginal) => ({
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
