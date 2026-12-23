// CMP-026: a menu that would leave the screen on the left opens from the button's left edge instead.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MenuButton } from '../../../apps/web/src/ui-kit/MenuButton.tsx';

const open = async (left: number) => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left } as DOMRect);
  render(<MenuButton label="Mai multe" items={[{ label: 'Unu', onSelect: () => {} }]} />);
  await userEvent.click(screen.getByRole('button', { name: 'Mai multe' }));
  return screen.getByRole('menu');
};

afterEach(() => vi.restoreAllMocks());

describe('MenuButton at the screen edge', () => {
  test('stays right-aligned when it fits', async () => {
    expect((await open(12)).dataset.align).toBeUndefined();
  });

  test('opens from the left edge when it would be cut off', async () => {
    expect((await open(-40)).dataset.align).toBe('start');
  });
});
