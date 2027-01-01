// Task 906 (ADR-044): the consent record is read again on each move to a journal route, and no journal screen mounts
// while the first answer is pending.
import { act, screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import { readCache } from '../../../apps/web/src/platform/read-cache/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/identity.ts';
import '../modules/food.ts';
import '../modules/consent.ts';

const nav = () => within(screen.getByRole('navigation', { name: t('nav.primary') }));
const dayHeading = () => screen.findByRole('heading', { level: 1, name: t('food.day.title') });

describe.each(WIDTHS)('health consent on journal routes at %i px', (width) => {
  test('a withdrawal made elsewhere opens the consent step on the next move and drops the loaded days', async () => {
    const identity = fakeIdentity();
    const { user } = renderApp({ route: '/mancare', width, account: CLIENT, data: { identity } });
    await dayHeading();
    await user.click(screen.getByRole('link', { name: t('nav.account') }));
    await user.click(await screen.findByRole('link', { name: t('nav.connections') }));
    await screen.findByRole('heading', { level: 1, name: t('conn.title') });
    const [consent] = identity.consents;
    if (consent) consent.withdrawnAt = '2026-12-08T09:59:00.000Z' as Instant;
    readCache.set(CLIENT.id, 'food-day:2026-12-08', { entries: [] });

    await user.click(nav().getByRole('link', { name: t('nav.food') }));

    expect(await screen.findByRole('heading', { level: 1, name: t('consent.title') })).toBeTruthy();
    expect(readCache.size()).toBe(0);
  });

  test('while the record loads the journal screen is not mounted and reads nothing', async () => {
    const identity = fakeIdentity();
    const read = identity.getHealthConsents.bind(identity);
    let answer = (): void => undefined;
    const gate = new Promise<void>((resolve) => (answer = resolve));
    identity.getHealthConsents = async () => {
      await gate;
      return read();
    };
    const food = fakeFood();
    renderApp({ route: '/mancare', width, account: CLIENT, data: { identity, food } });
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    expect(screen.queryByRole('heading', { name: t('food.day.title') })).toBeNull();
    expect(food.calls.filter((c) => c.name === 'getFoodDay')).toHaveLength(0);

    await act(async () => answer());

    expect(await dayHeading()).toBeTruthy();
  });
});
