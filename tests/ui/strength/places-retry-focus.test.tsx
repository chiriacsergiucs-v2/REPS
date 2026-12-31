// Places: a successful retry removes its button, so the screen's title takes the focus.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import { PlacesScreen } from '../../../apps/web/src/domains/strength/ui/PlacesScreen.tsx';
import { ToastProvider } from '../../../apps/web/src/ui-kit/index.ts';

test('after a failed read, a successful retry focuses the title', async () => {
  const locations = vi
    .fn()
    .mockResolvedValueOnce(err({ kind: 'offline' }))
    .mockResolvedValue(ok([]));
  const ctx = {
    accountId: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d',
    online: true,
    nav: { href: (p: string) => p, go: () => undefined, back: () => undefined },
    data: {},
  };
  render(
    <ToastProvider routeKey="x">
      <main>
        <PlacesScreen ctx={ctx as never} server={{ locations } as never} />
      </main>
    </ToastProvider>,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: t('action.retry') }));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
});
