// SCR-056 Goals and targets (F-093, F-095; screens.md; ui-tests.md §3): UIAC-SCR056-01..05 at 390 and 1280 px with the
// in-memory food `data/` fake; T-276 (goal save and display), T-278 (trainer goal shown labelled), T-284 (target save).
// Amounts are the person's own: nothing is suggested, computed or prefilled (D-482, D-484).
import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const ROUTE = '/mancare/obiective';
afterEach(() => {
  vi.restoreAllMocks();
});

async function typeGoal(user: UserEvent, energy: string) {
  await user.type(await screen.findByRole('textbox', { name: t('food.goals.energy') }), energy);
  await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
}

describe.each(WIDTHS)('SCR-056 at %i px', (width) => {
  test('UIAC-SCR056-01 T-276 no goal: "Niciun obiectiv stabilit"; 2000 kcal saved shows "Obiectivul tău: 2000 kcal pe zi"', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    expect(await screen.findByRole('heading', { level: 1, name: t('food.goals.title') })).toBeTruthy();
    expect(await screen.findByText(t('food.goals.none'))).toBeTruthy();
    // Nothing is suggested or prefilled.
    expect((screen.getByRole('textbox', { name: t('food.goals.energy') }) as HTMLInputElement).value).toBe('');
    await typeGoal(user, '2000');
    await user.click(screen.getByRole('button', { name: t('food.goals.save') }));
    expect(await screen.findByText(t('food.goals.current', { energy: '2.000 kcal' }))).toBeTruthy();
    expect(screen.getByText(t('food.goals.saved'))).toBeTruthy();
    expect(food.calls.filter((c) => c.name === 'saveGoal')).toHaveLength(1);
    expect(food.goals[0]).toMatchObject({ energy: { value: '2000', unit: 'kcal' }, proteinG: null });
    expectHeadingOutline();
  });

  test('UIAC-SCR056-02 the energy "0": the invalid text shows and nothing is sent', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await typeGoal(user, '0');
    await user.click(screen.getByRole('button', { name: t('food.goals.save') }));
    expect(await screen.findByText(t('food.targets.invalid'))).toBeTruthy();
    expect(screen.getByRole('textbox', { name: t('food.goals.energy') }).getAttribute('aria-invalid')).toBe('true');
    expect(food.calls.filter((c) => c.name === 'saveGoal')).toHaveLength(0);
  });

  test('UIAC-SCR056-03 T-278 a trainer goal is shown labelled next to the own goal; the screen has no recommendation', async () => {
    const food = fakeFood();
    const base = {
      clientId: OWNER,
      proteinG: null,
      fatG: null,
      carbohydrateG: null,
      effectiveFrom: '2026-12-01' as CivilDate,
      revision: 1,
    };
    food.goals.push(
      {
        ...base,
        id: '00000000-0000-4000-8000-0000000000f1' as Uuid,
        setBy: OWNER,
        energy: { value: '2000' as Decimal, unit: 'kcal' },
      },
      {
        ...base,
        id: '00000000-0000-4000-8000-0000000000f2' as Uuid,
        setBy: '00000000-0000-4000-8000-0000000000a1' as typeof OWNER,
        energy: { value: '2200' as Decimal, unit: 'kcal' },
      },
    );
    renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    expect(await screen.findByText(t('food.goals.current', { energy: '2.000 kcal' }))).toBeTruthy();
    expect(screen.getByText(t('food.goals.trainer', { energy: '2.200 kcal' }))).toBeTruthy();
    expect(document.body.textContent ?? '').not.toMatch(/recomand|ideal|sugerat/i);
  });

  test('UIAC-SCR056-04 T-284 "Fibre", 25, every day: the row reads "Fibre: 25 g · În fiecare zi"; water shows ml', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    expect(await screen.findByText(t('food.targets.empty'))).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: t('food.nutrient.fibre') }));
    await user.type(screen.getByRole('textbox', { name: t('food.targets.amount') }), '25');
    await user.click(screen.getByRole('radio', { name: t('food.targets.everyDay') }));
    await user.click(screen.getByRole('button', { name: t('food.targets.add') }));
    expect(await screen.findByText('Fibre: 25 g · În fiecare zi')).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: t('food.nutrient.water') }));
    await user.type(screen.getByRole('textbox', { name: t('food.targets.amount') }), '2000');
    await user.click(screen.getByRole('button', { name: t('food.targets.add') }));
    expect(await screen.findByText(/Apă: 2\.000 ml/)).toBeTruthy();
    expect(food.targets.map((x) => x.nutrient).sort()).toEqual(['fibre', 'water']);
  });

  test('UIAC-SCR056-05 the amount "0": the invalid text shows and nothing is sent', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.targets.empty'));
    await user.click(screen.getByRole('radio', { name: t('food.nutrient.fibre') }));
    await user.type(screen.getByRole('textbox', { name: t('food.targets.amount') }), '0');
    await user.click(screen.getByRole('button', { name: t('food.targets.add') }));
    expect(await screen.findByText(t('food.targets.invalid'))).toBeTruthy();
    expect(food.calls.filter((c) => c.name === 'saveNutrientTarget')).toHaveLength(0);
  });
});
