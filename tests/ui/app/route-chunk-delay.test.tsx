// Audit P5-75: a route chunk that takes long shows nothing under 400 ms, then announces the loading state. The history
// chunk is replaced by one that answers when the test says so; the find-it harness is not used, as it preloads chunks.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import type { AccountId } from '@reps/shared/ids';
import { App } from '../../../apps/web/src/app/App.tsx';
import { href } from '../../../apps/web/src/app/router.tsx';
import type { AppData } from '../../../apps/web/src/app/services.tsx';
import { fakeConsent } from '../../find-it/fakes/consent.ts';
import { fakeFood } from '../../find-it/fakes/food.ts';
import { fakeIdentity } from '../../find-it/fakes/identity.ts';
import { fakeStrength } from '../../find-it/fakes/strength.ts';
import { fakeTransfer } from '../../find-it/fakes/transfer.ts';
import { productionParts } from '../../../apps/web/src/app/production.tsx';

const CLIENT = { id: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId, email: 'ana@example.test' };

const chunk = vi.hoisted(() => {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  return { gate, release: () => release() };
});
vi.mock('../../../apps/web/src/app/routes/History.tsx', async () => {
  await chunk.gate;
  return { History: () => <h1 tabIndex={-1}>Istoric încărcat</h1> };
});

afterEach(cleanup);

describe('a slow route chunk', () => {
  test('shows nothing at first, then announces the loading state until the screen arrives', async () => {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList;
    window.history.replaceState(null, '', href('/istoric'));
    const strength = fakeStrength();
    const data = {
      identity: fakeIdentity(),
      food: fakeFood(),
      consent: fakeConsent(),
      strength,
      transfer: fakeTransfer(strength),
      resendPending: async () => undefined,
    } as unknown as AppData;
    render(
      <App
        parts={productionParts}
        services={{ account: CLIENT, now: () => '2026-12-08T10:00:00.000Z' as Instant, data }}
      />,
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByText(t('state.loading'))).toBeNull();

    expect(await screen.findByText(t('state.loading'), {}, { timeout: 2000 })).toBeTruthy();

    await act(async () => chunk.release());
    expect(await screen.findByRole('heading', { level: 1, name: 'Istoric încărcat' })).toBeTruthy();
    expect(screen.queryByText(t('state.loading'))).toBeNull();
  });
});
