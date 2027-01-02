// design-system §11 with route chunks (G-092): in the app's own structure (persistent shell, Suspense around the
// outlet) a route whose chunk has not loaded yet suspends; focus must still move to the new screen's h1, never stay on
// the previous screen's hidden h1 or fall to the body. The route chunks are not preloaded in this file.
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { App } from '../../../apps/web/src/app/App.tsx';
import { href } from '../../../apps/web/src/app/router.tsx';
import type { Account, AppData } from '../../../apps/web/src/app/services.tsx';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { fakeCoaching, fakeTrainerReads } from '../../find-it/fakes/coaching.ts';
import { fakeConsent } from '../../find-it/fakes/consent.ts';
import { fakeFood } from '../../find-it/fakes/food.ts';
import { fakeIdentity } from '../../find-it/fakes/identity.ts';
import { fakeStrength } from '../../find-it/fakes/strength.ts';
import { fakeTransfer } from '../../find-it/fakes/transfer.ts';
import { productionParts } from '../../../apps/web/src/app/production.tsx';

// The coaching route chunk is held until the test releases it, so the test can look at the app while it suspends.
const chunk = vi.hoisted(() => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  return { gate, release: () => release() };
});
vi.mock('../../../apps/web/src/app/screens-coaching.tsx', async (original) => {
  await chunk.gate;
  return original();
});

const ACCOUNT: Account = { id: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId, email: 'ana@example.test' };

function data(): AppData {
  const reads = fakeTrainerReads({ readable: () => false, nutritionReadable: () => false });
  return {
    identity: fakeIdentity(),
    food: fakeFood(),
    consent: fakeConsent(),
    strength: fakeStrength(),
    transfer: fakeTransfer(),
    coaching: fakeCoaching({ me: ACCOUNT.id, role: 'client' }),
    strengthTrainer: reads.strength,
    foodTrainer: reads.food,
    resendPending: async () => undefined,
  };
}

describe('G-092 focus after a route change to a chunk that is still loading', () => {
  test('focus moves to the new h1, not the hidden h1 of the previous screen', async () => {
    window.history.replaceState(null, '', href('/nu-exista'));
    render(
      <App
        parts={productionParts}
        services={{ account: ACCOUNT, now: () => '2026-12-08T10:00:00.000Z' as Instant, data: data() }}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    // Awaited act: React retries the suspended render inside the act scope that started it.
    await act(async () => screen.getByRole('link', { name: t('nav.account') }).click());
    const connections = await screen.findByRole('link', { name: t('nav.connections') });
    await act(async () => connections.click());
    // While the chunk is held, the previous screen is gone (Suspense keyed by path), not kept hidden in place.
    expect(document.querySelector('main h1')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('main'));
    await act(async () => chunk.release());
    const heading = await screen.findByRole('heading', { level: 1, name: t('conn.title') });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(screen.queryByRole('heading', { level: 1, name: t('notFound.title') })).toBeNull();
  });
});
