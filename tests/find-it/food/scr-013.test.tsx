// SCR-013 Energy only (screens.md; ui-tests.md §3): UIAC-SCR013-01..02 at 390 and 1280 px with the in-memory food
// `data/` fake, and the screen part of T-126, T-127 and T-229 (AC-F033-01, AC-F033-02, AC-F017-08). The value is the
// person's number for the whole portion; nothing is computed (BR-013).
import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';

const appPath = () => `${window.location.pathname}${window.location.search}`;
const saveButton = () => screen.getByRole('button', { name: t('food.form.save') });

async function fill(user: UserEvent, value: string) {
  await user.type(await screen.findByRole('textbox', { name: t('food.energy.value') }), value);
  await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(WIDTHS)('SCR-013 at %i px', (width) => {
  test('UIAC-SCR013-01 T-127 500 kcal unticked: nothing is sent and the hint is announced', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: '/mancare/energie?data=2026-12-08', width, account: CLIENT, data: { food } });
    expect(await screen.findByRole('heading', { level: 1, name: t('food.energy.title') })).toBeTruthy();
    await fill(user, '500');
    const box = screen.getByRole('checkbox', { name: t('food.energy.confirm') });
    expect((box as HTMLInputElement).checked).toBe(false);
    expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    await user.click(saveButton());
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.energy.confirmHint'));
    expect(food.calls).toHaveLength(0);
  });

  test('UIAC-SCR013-02 T-126 500 kcal ticked and saved: the day shows "500 kcal" tagged "doar energie"', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: '/mancare/energie?data=2026-12-08', width, account: CLIENT, data: { food } });
    await fill(user, '500');
    await user.click(screen.getByRole('checkbox', { name: t('food.energy.confirm') }));
    await user.click(saveButton());
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-08'));
    const row = await screen.findByRole('link', { name: new RegExp('500 kcal') });
    expect(row.closest('li')?.textContent).toContain(t('food.entry.energyOnly'));
    expect(food.calls[0]?.payload).toMatchObject({
      route: 'energy_only',
      labelEnergyValue: '500',
      basis: 'whole_portion',
      wholePortionConfirmed: true,
    });
  });

  test('T-229 AC-F017-08 offline Save sends nothing and keeps the value', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: '/mancare/energie', width, account: CLIENT, data: { food } });
    await fill(user, '500');
    await user.click(screen.getByRole('checkbox', { name: t('food.energy.confirm') }));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    food.offline = true;
    window.dispatchEvent(new Event('offline'));
    await screen.findByText(t('banner.offline'));
    await user.click(saveButton());
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.offlineWrite'));
    expect(food.calls).toHaveLength(0);
    expect((screen.getByRole('textbox', { name: t('food.energy.value') }) as HTMLInputElement).value).toBe('500');
  });

  test('"Introdu valorile de pe etichetă" leads to the label form for the same day', async () => {
    renderApp({ route: '/mancare/energie?data=2026-12-07', width, account: CLIENT, data: { food: fakeFood() } });
    const link = await screen.findByRole('link', { name: t('food.add.label') });
    expect(link.getAttribute('href')).toContain('/mancare/adauga?data=2026-12-07');
  });
});
