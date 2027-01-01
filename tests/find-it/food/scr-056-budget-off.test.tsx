// F-107 off (Task 213, T-201): the weekly budget section is absent from SCR-056 and the budget is never read. The
// feature constant is stubbed before the app is imported, so the screen composition is built with F-107 disabled.
import { screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';

vi.stubGlobal('__FEATURE_F_107__', false);
const getWeekProgress = vi.hoisted(() => vi.fn());
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodBudget: { getWeekProgress, setWeeklyBudget: vi.fn() },
}));
await import('../modules/food.ts');
const { CLIENT, renderApp } = await import('../setup.tsx');

describe('SCR-056 with F-107 off', () => {
  test('T-201 the goals screen shows no budget section and reads no budget', async () => {
    renderApp({ route: '/mancare/obiective', account: CLIENT });
    expect(await screen.findByRole('heading', { level: 1, name: t('food.goals.title') })).toBeTruthy();
    expect(screen.queryByRole('region', { name: t('food.budget.title') })).toBeNull();
    expect(screen.queryByText(t('food.budget.title'))).toBeNull();
    expect(getWeekProgress).not.toHaveBeenCalled();
  });
});
