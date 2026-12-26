// Audit P1-50: a failed read of the net-carbohydrate setting draws no switch, says so and offers a retry.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { FoodSettingsData } from '@reps/domain-food';
import { err, ok } from '@reps/shared/result';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import { NetCarbsSection } from '../../../apps/web/src/domains/food/ui/NetCarbsSection.tsx';
import type { FoodNav } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { fakeFood, OWNER } from '../../find-it/fakes/food.ts';

const DATE = '2026-12-08' as CivilDate;

const mount = (settings: FoodSettingsData) =>
  render(
    <NetCarbsSection
      data={fakeFood()}
      accountId={OWNER}
      nav={{} as FoodNav}
      today={DATE}
      zone={'Europe/Bucharest' as IanaZone}
      online
      now={() => '2026-12-08T10:00:00.000Z' as Instant}
      date={DATE}
      entries={[]}
      settings={settings}
    />,
  );

const retryName = () => t('a11y.itemAction', { action: t('action.retry'), item: t('food.netCarbs.toggle') });

describe('NetCarbsSection when the setting cannot be read', () => {
  test('the message is an alert, no switch is drawn, and Retry reads again', async () => {
    const getSettings = vi
      .fn<FoodSettingsData['getSettings']>()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok({ netCarbsMode: true, revision: 1 }));
    mount({ getSettings, setNetCarbsMode: vi.fn() });
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.netCarbs.readFailed'));
    expect(screen.queryByRole('checkbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: retryName() }));
    expect(await screen.findByRole('checkbox', { name: t('food.netCarbs.toggle') })).toHaveProperty('checked', true);
    expect(getSettings).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(t('food.netCarbs.readFailed'))).toBeNull();
  });

  test('offline the line shows without an alert of its own', async () => {
    mount({ getSettings: async () => err({ kind: 'offline' }), setNetCarbsMode: vi.fn() });
    expect(await screen.findByText(t('food.netCarbs.readFailed'))).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});
