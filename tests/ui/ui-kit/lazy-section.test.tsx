// Task 990: a section whose chunk fails shows the error in place, and Retry loads it.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { lazySection } from '../../../apps/web/src/ui-kit/lazySection.tsx';

test('a failed load leaves the screen and Retry asks for the section again', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const load = vi
    .fn()
    .mockRejectedValueOnce(new Error('chunk'))
    .mockResolvedValue(() => <p>sectiune</p>);
  const Section = lazySection(load);
  render(
    <>
      <p>ecran</p>
      <Section />
    </>,
  );
  await userEvent.click(await screen.findByRole('button', { name: t('action.retry') }));
  expect(await screen.findByText('sectiune')).toBeTruthy();
  expect(screen.getByText('ecran')).toBeTruthy();
  expect(load).toHaveBeenCalledTimes(2);
});
