// SCR-002 deletions: every confirmed question is a new command. A reused operation id, here after an unconfirmed first
// answer, could replay an old answer and delete nothing.
import { screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import type { Session } from '../../../apps/web/src/domains/identity/index.ts';
import { fakeIdentity } from '../../find-it/fakes/identity.ts';
import { CLIENT, renderApp } from '../../find-it/setup.tsx';

const hold = vi.hoisted(() => ({ deletePlans: vi.fn() }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const food = await original<typeof import('../../../apps/web/src/domains/food/index.ts')>();
  return { ...food, foodPlans: { ...food.foodPlans, deletePlans: hold.deletePlans } };
});

const stored: Session = {
  accountId: CLIENT.id,
  email: CLIENT.email,
  expiresAt: '2026-12-08T11:00:00.000Z' as Instant,
};

test('two confirmed deletes send two different operation ids', async () => {
  hold.deletePlans
    .mockResolvedValueOnce({ ok: false, error: { kind: 'unconfirmed' } })
    .mockResolvedValueOnce({ ok: true, value: { removed: 2 } });
  const identity = fakeIdentity({ stored, consent: 'withdrawn' });
  const { user } = renderApp({ route: '/cont', account: 'restore', data: { identity } });
  const confirm = async () => {
    await user.click(await screen.findByRole('button', { name: t('account.deletePlans') }, { timeout: 5000 }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
  };
  await confirm();
  await screen.findByRole('alert');
  await confirm();
  await waitFor(() => expect(hold.deletePlans).toHaveBeenCalledTimes(2));
  expect(await screen.findByText(t('account.deletePlans.done'))).toBeTruthy();
  const ids = hold.deletePlans.mock.calls.map(([opts]) => (opts as { operationId: string }).operationId);
  expect(ids[0]).toBeTruthy();
  expect(ids[1]).not.toBe(ids[0]);
});
