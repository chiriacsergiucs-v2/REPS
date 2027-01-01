// SCR-012 Label entry (screens.md; ui-tests.md §3): UIAC-SCR012-01..09 at 390 and 1280 px with the in-memory food
// `data/` fake, and the screen part of T-045, T-046, T-221 and T-229 (AC-F014-01..07, AC-F017-02, AC-F017-08,
// AC-F032-01..04). Every number is typed by the person as on a label; nothing is preselected (D-301).
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const appPath = () => `${window.location.pathname}${window.location.search}`;
const preview = () => screen.getByRole('status', { name: t('food.form.preview') });
const saveButton = () => screen.getByRole('button', { name: t('food.form.save') });

async function fill(
  user: UserEvent,
  values: { value: string; unit?: 'kcal' | 'kJ'; basis: string; portion: string; measure?: string },
) {
  await user.type(await screen.findByRole('textbox', { name: t('food.form.value') }), values.value);
  await user.click(screen.getByRole('radio', { name: t(values.unit === 'kJ' ? 'food.unit.kJ' : 'food.unit.kcal') }));
  await user.click(screen.getByRole('radio', { name: values.basis }));
  await user.type(screen.getByRole('textbox', { name: t('food.form.portion') }), values.portion);
  if (values.measure) await user.click(screen.getByRole('radio', { name: values.measure }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(WIDTHS)('SCR-012 at %i px', (width) => {
  test('UIAC-SCR012-01 T-045 TV-001 the portion energy updates on every input, before Save', async () => {
    const food = fakeFood();
    const { user } = renderApp({
      route: '/mancare/adauga?data=2026-12-08&fila=manual',
      width,
      account: CLIENT,
      data: { food },
    });
    expect(await screen.findByRole('heading', { level: 1, name: t('food.form.title.new') })).toBeTruthy();
    await fill(user, { value: '60', basis: t('food.basis.per100g'), portion: '150' });
    expect(preview().textContent).toBe('90 kcal');
    const portion = screen.getByRole('textbox', { name: t('food.form.portion') });
    await user.clear(portion);
    await user.type(portion, '100');
    expect(preview().textContent).toBe('60 kcal');
    expect(food.calls).toHaveLength(0);
  });

  test('UIAC-SCR012-02 T-046 no basis is checked; the blocked Save names and focuses the basis group (D-301)', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: '/mancare/adauga?fila=manual', width, account: CLIENT, data: { food } });
    const basis = await screen.findByRole('radiogroup', { name: t('food.form.basis') });
    for (const radio of within(basis).getAllByRole('radio'))
      expect(radio.getAttribute('aria-checked')).not.toBe('true');
    for (const name of [t('food.form.unit'), t('food.form.measure')]) {
      const group = screen.getByRole('radiogroup', { name });
      for (const radio of within(group).getAllByRole('radio'))
        expect(radio.getAttribute('aria-checked')).not.toBe('true');
    }
    expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    await user.click(saveButton());
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.form.basisRequired'));
    expect(basis.contains(document.activeElement)).toBe(true);
    expect(food.calls).toHaveLength(0);
  });

  test('UIAC-SCR012-03 TV-010 the preview shows "12 kcal" and the payload carries the inputs that give 11.55', async () => {
    const food = fakeFood();
    const { user } = renderApp({
      route: '/mancare/adauga?data=2026-12-08&fila=manual',
      width,
      account: CLIENT,
      data: { food },
    });
    await fill(user, { value: '33', basis: t('food.basis.per100g'), portion: '35' });
    expect(preview().textContent).toBe('12 kcal');
    await user.click(saveButton());
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-08'));
    const [saved] = [...food.entries.values()];
    expect(saved?.energyValue).toBe('11.55');
    expect(food.calls[0]?.payload).toMatchObject({ labelEnergyValue: '33', portionQuantity: '35', basis: 'per_100_g' });
  });

  test('UIAC-SCR012-04 "la 100 g" with the measure "ml": the grams message shows and nothing is sent', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: '/mancare/adauga?fila=manual', width, account: CLIENT, data: { food } });
    await fill(user, { value: '60', basis: t('food.basis.per100g'), portion: '30', measure: t('food.measure.ml') });
    await user.click(saveButton());
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.form.needGrams'));
    expect(preview().textContent).toBe(t('food.form.previewEmpty'));
    expect(food.calls).toHaveLength(0);
  });

  test('UIAC-SCR012-05 T-122 a copy of the 7 Dec entry: "Copiat din 7 dec.", today\'s date, leaving creates nothing', async () => {
    const food = fakeFood();
    const source = food.seed({
      journalDate: '2026-12-07',
      energyValue: '90',
      foodName: 'Iaurt natural',
      labelEnergyValue: '60' as never,
      basis: 'per_100_g',
      portionQuantity: '150' as never,
      portionMeasure: 'g',
    });
    const { user } = renderApp({
      route: `/mancare/adauga?copiaza=${source.id}`,
      width,
      account: CLIENT,
      data: { food },
    });
    expect(await screen.findByRole('heading', { level: 1, name: t('food.form.title.copy') })).toBeTruthy();
    // UIAC-SCR012-05 names "7 dec." without the year: the source is in the current year (G-029).
    expect(await screen.findAllByText('Copiat din 7 dec.')).toHaveLength(2);
    expect((screen.getByLabelText(t('food.form.date')) as HTMLInputElement).value).toBe('2026-12-08');
    expect((screen.getByRole('textbox', { name: t('food.form.value') }) as HTMLInputElement).value).toBe('60');
    expect(preview().textContent).toBe('90 kcal');
    await user.click(screen.getByRole('button', { name: t('action.back') }));
    expect(
      food.calls.filter(
        (c) =>
          ![
            'getFoodEntry',
            'getFoodDay',
            'getWaterDay',
            'getFasts',
            'getGoals',
            'getDayNutrients',
            'getNutrientTargets',
          ].includes(c.name),
      ),
    ).toHaveLength(0);
    expect(food.entries.size).toBe(1);
  });

  test('UIAC-SCR012-06 T-221 a lost answer: "Încearcă din nou" twice sends the same operation id, the values stay', async () => {
    const food = fakeFood();
    food.dropAcks = 3;
    const { user } = renderApp({
      route: '/mancare/adauga?data=2026-12-08&fila=manual',
      width,
      account: CLIENT,
      data: { food },
    });
    await fill(user, { value: '60', basis: t('food.basis.per100g'), portion: '150' });
    await user.click(saveButton());
    await user.click(await screen.findByRole('button', { name: t('action.retry') }));
    await user.click(await screen.findByRole('button', { name: t('action.retry') }));
    await screen.findByRole('button', { name: t('action.retry') });
    const ids = food.calls.map((c) => c.operationId);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(1);
    expect(food.entries.size).toBe(1);
    expect((screen.getByRole('textbox', { name: t('food.form.value') }) as HTMLInputElement).value).toBe('60');
  });

  test('G-027 an unconfirmed save survives leaving the form: the new form resends the same operation id', async () => {
    const food = fakeFood();
    food.dropAcks = 1;
    const { user } = renderApp({
      route: '/mancare/adauga?data=2026-12-08&fila=manual',
      width,
      account: CLIENT,
      data: { food },
    });
    await fill(user, { value: '60', basis: t('food.basis.per100g'), portion: '150' });
    await user.click(saveButton());
    await screen.findByRole('button', { name: t('action.retry') });
    await user.click(screen.getByRole('button', { name: t('action.back') }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: t('food.form.checkDay') }),
    );
    await waitFor(() => expect(appPath()).not.toContain('/adauga'));
    // A fresh mount of the form: the component state is gone, the tab's pending store is not.
    window.history.pushState(null, '', '/mancare/adauga?data=2026-12-08&fila=manual');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await fill(user, { value: '60', basis: t('food.basis.per100g'), portion: '150' });
    await user.click(saveButton());
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-08'));
    const saves = food.calls.filter((c) => c.name === 'saveFoodEntry');
    expect(saves).toHaveLength(2);
    expect(new Set(saves.map((c) => c.operationId)).size).toBe(1);
    expect(food.entries.size).toBe(1);
  });

  test('UIAC-SCR012-07 T-052 a first save carries elapsedMs measured on the device; the toast says "Intrare salvată"', async () => {
    const food = fakeFood();
    const { user } = renderApp({
      route: '/mancare/adauga?data=2026-12-08&fila=manual',
      width,
      account: CLIENT,
      data: { food },
    });
    await fill(user, { value: '60', basis: t('food.basis.per100g'), portion: '150' });
    await user.click(saveButton());
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-08'));
    const payload = food.calls[0]?.payload as { elapsedMs?: unknown; route?: unknown };
    expect(payload.route).toBe('manual');
    expect(Number.isInteger(payload.elapsedMs)).toBe(true);
    expect(payload.elapsedMs as number).toBeGreaterThanOrEqual(0);
    expect(await screen.findByText(t('food.saved'))).toBeTruthy();
    expect(await screen.findByText(t('food.day.total', { kcal: '90', entries: '1 intrare' }))).toBeTruthy();
  });

  test('UIAC-SCR012-08 "37,5" typed with a comma is read as 37.5', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: '/mancare/adauga?fila=manual', width, account: CLIENT, data: { food } });
    await fill(user, { value: '37,5', basis: t('food.basis.perServing'), portion: '2' });
    expect(preview().textContent).toBe('75 kcal');
  });

  test('UIAC-SCR012-09 T-221 Back while unconfirmed warns instead of "Renunți…"; the retry after "Rămâi aici" keeps the id', async () => {
    const food = fakeFood();
    food.dropAcks = 1;
    const { user } = renderApp({
      route: '/mancare/adauga?data=2026-12-08&fila=manual',
      width,
      account: CLIENT,
      data: { food },
    });
    await fill(user, { value: '60', basis: t('food.basis.per100g'), portion: '150' });
    await user.click(saveButton());
    await screen.findByRole('button', { name: t('action.retry') });
    await user.click(screen.getByRole('button', { name: t('action.back') }));
    const dialog = await screen.findByRole('alertdialog', { name: t('food.form.leaveUnconfirmed') });
    expect(screen.queryByText(t('food.form.discard.title'))).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: t('food.form.stay') }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-08'));
    const saves = food.calls.filter((c) => c.name === 'saveFoodEntry');
    expect(saves).toHaveLength(2);
    expect(new Set(saves.map((c) => c.operationId)).size).toBe(1);
    expect(food.entries.size).toBe(1);
  });

  test('T-229 AC-F017-08 offline Save stores nothing, says so and keeps the values (D-345)', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: '/mancare/adauga?fila=manual', width, account: CLIENT, data: { food } });
    await fill(user, { value: '60', basis: t('food.basis.per100g'), portion: '150' });
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    food.offline = true;
    window.dispatchEvent(new Event('offline'));
    await screen.findByText(t('banner.offline'));
    await user.click(saveButton());
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.offlineWrite'));
    expect(food.calls).toHaveLength(0);
    expect((screen.getByRole('textbox', { name: t('food.form.value') }) as HTMLInputElement).value).toBe('60');
  });

  test('AC-F014-06 as sold and weighed prepared: the prepared-value message blocks Save (BR-010)', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: '/mancare/adauga?fila=manual', width, account: CLIENT, data: { food } });
    await fill(user, { value: '350', basis: t('food.basis.per100g'), portion: '80' });
    await user.click(screen.getByRole('radio', { name: t('food.prep.asSold') }));
    await user.click(screen.getByRole('checkbox', { name: t('food.form.weighedPrepared') }));
    await user.click(saveButton());
    expect((await screen.findAllByText(t('food.form.needPrepared'))).length).toBeGreaterThan(0);
    expect(food.calls).toHaveLength(0);
  });

  test('a dirty form: Back asks "Renunți la această intrare?"; "Renunță" returns to the day', async () => {
    const { user } = renderApp({
      route: '/mancare/adauga?data=2026-12-07&fila=manual',
      width,
      account: CLIENT,
      data: { food: fakeFood() },
    });
    await user.type(await screen.findByRole('textbox', { name: t('food.form.value') }), '60');
    await user.click(screen.getByRole('button', { name: t('action.back') }));
    const dialog = await screen.findByRole('alertdialog', { name: t('food.form.discard.title') });
    await user.click(within(dialog).getByRole('button', { name: t('food.form.discard') }));
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-07'));
  });

  test('C-FO-02 T-059 edit: "Salvează modificările" saves revision 2; a stale revision shows the conflict panel', async () => {
    const food = fakeFood();
    const entry = food.seed({
      journalDate: '2026-12-08',
      energyValue: '90',
      labelEnergyValue: '60' as never,
      basis: 'per_100_g',
      portionQuantity: '150' as never,
      portionMeasure: 'g',
    });
    const { user } = renderApp({
      route: `/mancare/intrare/${entry.id}/editeaza`,
      width,
      account: CLIENT,
      data: { food },
    });
    const portion = await screen.findByRole('textbox', { name: t('food.form.portion') });
    await waitFor(() => expect((portion as HTMLInputElement).value).toBe('150'));
    // Another device changes the entry first (BR-020).
    food.entries.set(entry.id, { ...entry, revision: 2, energyValue: '120' as never, portionQuantity: '200' as never });
    await user.clear(portion);
    await user.type(portion, '100');
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('conflict.reapply') }));
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-08'));
    expect(food.entries.get(entry.id)?.revision).toBe(3);
    expect(food.entries.get(entry.id)?.energyValue).toBe('60');
  });
});

describe.each(WIDTHS)('SCR-012 nutrient fields at %i px', (width) => {
  test('UIAC-SCR012-10 T-267 only "Fibre" = "2,5" is sent as 2.5 and the other five are absent; "-1" in "Sare" blocks Save', async () => {
    const food = fakeFood();
    const { user } = renderApp({
      route: '/mancare/adauga?data=2026-12-08&fila=manual',
      width,
      account: CLIENT,
      data: { food },
    });
    await fill(user, { value: '60', basis: t('food.basis.per100g'), portion: '150' });
    expect(screen.getByText(t('food.nutrient.section'))).toBeTruthy();
    await user.type(screen.getByRole('textbox', { name: /^Fibre/ }), '2,5');
    await user.type(screen.getByRole('textbox', { name: /^Sare/ }), '-1');
    await user.click(saveButton());
    expect((await screen.findAllByText(t('food.nutrient.invalid'))).length).toBeGreaterThan(0);
    expect(food.calls.filter((c) => c.name === 'saveFoodEntry')).toHaveLength(0);
    await user.clear(screen.getByRole('textbox', { name: /^Sare/ }));
    await user.click(saveButton());
    await waitFor(() => expect(appPath()).toBe('/mancare/2026-12-08'));
    const payload = food.calls.find((c) => c.name === 'saveFoodEntry')?.payload as Record<string, unknown>;
    expect(payload).toMatchObject({ fibrePerBasis: '2.5' });
    for (const key of [
      'sugarsPerBasis',
      'saltPerBasis',
      'saturatedFatPerBasis',
      'cholesterolPerBasis',
      'sodiumPerBasis',
    ])
      expect(payload).not.toHaveProperty(key);
  });
});
