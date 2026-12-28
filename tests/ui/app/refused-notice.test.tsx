// Task 990: the notice of a save refused at the launch resend shows until the person closes it.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';

const state = vi.hoisted(() => ({ held: true, listener: () => {}, dismiss: vi.fn() }));
vi.mock('@reps/backend', async (original) => ({
  ...(await original<typeof import('@reps/backend')>()),
  hasRefusedSaves: () => state.held,
  subscribeRefusedSaves: (listener: () => void) => {
    state.listener = listener;
    return () => undefined;
  },
  dismissRefusedSaves: state.dismiss.mockImplementation(async () => {
    state.held = false;
    state.listener();
  }),
}));

const { RefusedSaveNotice } = await import('../../../apps/web/src/app/RefusedSaveNotice.tsx');

test('the refused save is announced and closing it dismisses it', async () => {
  render(<RefusedSaveNotice accountId={'a' as AccountId} />);
  expect(screen.getByRole('status').textContent).toContain(t('save.refused'));
  await userEvent.click(screen.getByRole('button', { name: t('action.close') }));
  expect(state.dismiss).toHaveBeenCalledWith('a');
  expect(screen.getByRole('status').textContent).toBe('');
});
