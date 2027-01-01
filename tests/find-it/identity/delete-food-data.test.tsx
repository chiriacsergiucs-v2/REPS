// ADR-049: after a consent withdrawal SCR-002 offers to delete the meal plans and the grocery list, each after a
// question; with consent given neither control shows; offline nothing is sent. The food commands are fakes.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import type { Session } from '../../../apps/web/src/domains/identity/index.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/identity.ts';
import '../modules/delete-food-data.ts';

const hold = vi.hoisted(() => ({
  deletePlans: vi.fn(async () => ({ ok: true, value: { removed: 2 } })),
  deleteList: vi.fn(async () => ({ ok: true, value: { removed: 1 } })),
}));
vi.mock('@reps/domain-food', async (original) => {
  const food = await original<typeof import('@reps/domain-food')>();
  return {
    ...food,
    foodPlans: { ...food.foodPlans, deletePlans: hold.deletePlans },
    foodGrocery: { ...food.foodGrocery, deleteList: hold.deleteList },
  };
});

const stored: Session = {
  accountId: CLIENT.id,
  email: CLIENT.email,
  expiresAt: '2026-12-08T11:00:00.000Z' as Instant,
};

const open = (width: (typeof WIDTHS)[number], consent: 'given' | 'withdrawn') => {
  const identity = fakeIdentity({ stored, ...(consent === 'withdrawn' ? { consent } : {}) });
  return renderApp({ route: '/cont', width, account: 'restore', data: { identity } }).user;
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const CASES = [
  ['account.deletePlans', hold.deletePlans],
  ['account.deleteList', hold.deleteList],
] as const;

describe.each(WIDTHS)('ADR-049 at %i px', (width) => {
  test.each(CASES)('%s asks, deletes and says so', async (key, command) => {
    const user = open(width, 'withdrawn');
    await user.click(await screen.findByRole('button', { name: t(key) }, { timeout: 5000 }));
    const dialog = await screen.findByRole('alertdialog', { name: t(`${key}.title`) });
    expect(within(dialog).getByText(t(`${key}.body`))).toBeTruthy();
    expect(command).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    await waitFor(() => expect(command).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(t(`${key}.done`))).toBeTruthy();
  });

  test('with consent given neither deletion is offered', async () => {
    open(width, 'given');
    await screen.findByRole('button', { name: t('account.consent.withdraw') }, { timeout: 5000 });
    for (const [key] of CASES) expect(screen.queryByRole('button', { name: t(key) })).toBeNull();
  });

  test('offline nothing is sent', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const user = open(width, 'withdrawn');
    await user.click(await screen.findByRole('button', { name: t('account.deletePlans') }, { timeout: 5000 }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(hold.deletePlans).not.toHaveBeenCalled();
  });
});
