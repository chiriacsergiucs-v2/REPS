// Cycle sharing (Task 365): opening and closing the parts form removes the pressed button, so the first control of the
// other view takes the focus.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { tHealth } from '@reps/i18n/health';
import { CycleSharing } from '../../../apps/web/src/domains/health/ui/CycleSharing.tsx';

test('focus follows the sharing form', async () => {
  const user = userEvent.setup();
  render(
    <CycleSharing
      trainer={{ relationshipId: 'r1' as never, name: 'Alex' }}
      share={undefined}
      busy={false}
      onSave={async () => true}
    />,
  );
  const start = () => screen.getByRole('button', { name: tHealth('health.share.start', { trainer: 'Alex' }) });
  await user.click(start());
  await waitFor(() => expect(document.activeElement).toBe(screen.getAllByRole('checkbox')[0]));
  await user.click(screen.getByRole('button', { name: tHealth('health.share.save') }));
  await waitFor(() => expect(document.activeElement).toBe(start()));
});
