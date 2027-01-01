// Audit batch B005 (P5-75): a route chunk that is still loading shows nothing under 400 ms, then announces the loading
// state. This file does not import the find-it harness: the harness loads every route chunk before the first test.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { App } from '../../../apps/web/src/app/App.tsx';
import type { AppData } from '../../../apps/web/src/app/services.tsx';
import { fakeCoaching, fakeTrainerReads } from '../fakes/coaching.ts';
import { fakeConsent } from '../fakes/consent.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { productionParts } from '../../../apps/web/src/app/production.tsx';

// The chunk of the history screen arrives only when the test releases it.
const chunk = vi.hoisted(() => {
  let release = (): void => undefined;
  const arrived = new Promise<void>((resolve) => (release = resolve));
  return { arrived, release: () => release() };
});
vi.mock('../../../apps/web/src/app/routes/History.tsx', async () => {
  await chunk.arrived;
  return { History: () => <h1>Istoric încărcat</h1> };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('a route chunk that is still loading', () => {
  test('shows nothing before 400 ms, then says it is loading', async () => {
    vi.useFakeTimers();
    window.history.replaceState(null, '', '/istoric');
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList;
    const account = { id: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId, email: 'ana@example.test' };
    const strength = fakeStrength();
    const reads = fakeTrainerReads({ readable: () => false, nutritionReadable: () => false });
    const data: AppData = {
      identity: fakeIdentity(),
      food: fakeFood(),
      consent: fakeConsent(),
      strength,
      transfer: fakeTransfer(strength),
      coaching: fakeCoaching({ me: account.id, role: 'client' }),
      strengthTrainer: reads.strength,
      foodTrainer: reads.food,
      resendPending: async () => undefined,
    };
    render(
      <App parts={productionParts} services={{ now: () => '2026-12-08T10:00:00.000Z' as Instant, data, account }} />,
    );
    // The consent gate reads first; its answers are promises, not timers.
    await act(() => vi.advanceTimersByTimeAsync(0));
    const loading = () => screen.queryByText(t('state.loading'));
    expect(loading()).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(399));
    expect(loading()).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(loading()?.closest('[role="status"]')).not.toBeNull();
    // It is the chunk that was waited for: releasing it shows the screen and ends the loading state.
    vi.useRealTimers();
    chunk.release();
    expect(await screen.findByRole('heading', { name: 'Istoric încărcat' })).toBeTruthy();
    expect(loading()).toBeNull();
  });
});
