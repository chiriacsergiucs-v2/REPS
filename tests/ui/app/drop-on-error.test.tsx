// Task 990: a part opened at app start whose chunk fails is dropped, and the app around it stays.
import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { DropOnError } from '../../../apps/web/src/app/DropOnError.tsx';

function Broken(): never {
  throw new Error('chunk');
}

test('the failed part is dropped and reported once', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const onError = vi.fn();
  render(
    <>
      <p>ecran</p>
      <DropOnError onError={onError}>
        <Broken />
      </DropOnError>
    </>,
  );
  expect(screen.getByText('ecran')).toBeTruthy();
  expect(onError).toHaveBeenCalledTimes(1);
});
