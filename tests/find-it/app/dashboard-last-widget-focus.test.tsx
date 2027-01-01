// SCR-069 edit mode (audit batch B036, P5-73): removing the last widget takes its "Remove" button with it; focus goes
// to the first control under the list, never to the page. On the trainer surface, because the client home has a widget
// that cannot be removed.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import type { Instant } from '@reps/shared/time';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { WIDTHS } from '../setup.tsx';
import { renderTrainer, resetCoaching, trainerWorld } from '../coaching/coaching-render.tsx';
import '../modules/coaching.ts';
import '../modules/coaching.ts';

afterEach(async () => {
  await resetCoaching();
  await closeDeviceStore();
});

describe.each(WIDTHS)('SCR-069 edit mode, last widget at %i px', (width) => {
  test('removing the only widget leaves focus on the first edit control', async () => {
    const identity = fakeIdentity();
    identity.layouts.trainer_home = {
      surface: 'trainer_home',
      layout: {
        version: 1,
        surface: 'trainer_home',
        widgets: [{ id: 'my_clients', type: 'my_clients', size: 'M', config: {} }],
      },
      revision: 1,
      updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
    };
    const { user } = renderTrainer(trainerWorld(), {
      route: '/conexiuni/panou',
      width,
      data: { identity, food: fakeFood() },
    });
    // The default layout paints first; edit only once the stored one-widget layout has replaced it.
    await screen.findByRole('region', { name: t('conn.myClients') });
    await waitFor(() => expect(screen.getAllByRole('region')).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: t('dashboard.edit') }));
    const clients = await screen.findByRole('group', { name: t('conn.myClients') });
    await user.click(
      within(clients).getByRole('button', {
        name: tWidgets('dashboard.action', { action: tWidgets('dashboard.remove'), widget: t('conn.myClients') }),
      }),
    );
    expect(screen.queryByRole('group')).toBeNull();
    expect(screen.getByRole('button', { name: tWidgets('dashboard.add') })).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: tWidgets('dashboard.undo') })),
    );
  });
});
