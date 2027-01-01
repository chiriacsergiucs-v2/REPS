// Macro totals of the day (Task 77, F-017; Task 82 breakdown) on SCR-011 Food day and the SCR-010 food summary at 390
// and 1280 px with the in-memory food fake: grams per macro in ro-RO ("12,5 g"), "Total incomplet", "fără date" never 0,
// the empty day, kcal and kJ on separate lines (T-191, T-193, T-194, T-197, T-198, T-216). The share of the macro energy
// (D-512 factors 4/9/4 kcal/g) is shown in the SCR-010 summary only; SCR-011 shows grams.
import { screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { formatPercent, t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import { fakeFood, type FakeFood } from '../fakes/food.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';
import '../modules/home.ts';

const DAY = '2026-12-08'; // the find-it clock is 2026-12-08, so SCR-010 shows this day
const grams = (carbohydrate: string | null, protein: string | null, fat: string | null) => ({
  carbohydratePerBasis: carbohydrate as Decimal | null,
  proteinPerBasis: protein as Decimal | null,
  fatPerBasis: fat as Decimal | null,
});

const macrosList = () => screen.getByRole('list', { name: t('food.day.macros.section') });
const lineTexts = () =>
  within(macrosList())
    .getAllByRole('listitem')
    .map((li) => li.textContent ?? '');

type Screen = { name: string; route: string };
const SCREENS: Screen[] = [
  { name: 'SCR-011', route: `/mancare/${DAY}` },
  { name: 'SCR-010', route: '/jurnal' },
];

function open(food: FakeFood, route: string, width: (typeof WIDTHS)[number], theme: 'light' | 'dark' = 'light') {
  return renderApp({ route, width, account: CLIENT, data: { food }, theme });
}

describe.each(WIDTHS)('macro totals at %i px', (width) => {
  describe.each(SCREENS)('$name', ({ route }) => {
    test('grams per macro in ro-RO, in the order carbohydrate, protein, fat', async () => {
      const food = fakeFood();
      food.seed({ journalDate: DAY, energyValue: '250', ...grams('30.5', '10', '12.5') });
      food.seed({ journalDate: DAY, energyValue: '100', ...grams('2', '1.5', '0.5') });
      open(food, route, width);
      expect(await screen.findByRole('list', { name: t('food.day.macros.section') })).toBeTruthy();
      const lines = lineTexts();
      expect(lines[0]).toContain('Carbohidrați: 32,5 g');
      expect(lines[1]).toContain('Proteine: 11,5 g');
      expect(lines[2]).toContain('Grăsimi: 13 g');
      expect(lines).toHaveLength(3);
      expect(screen.queryByText(/Total incomplet/)).toBeNull();
      expectHeadingOutline();
    });

    test('"Total incomplet" when some entries lack a macro; "fără date", never 0, when none carries it', async () => {
      const food = fakeFood();
      food.seed({ journalDate: DAY, energyValue: '90', ...grams(null, '4', null) });
      food.seed({ journalDate: DAY, energyValue: '60', ...grams(null, null, null) });
      open(food, route, width);
      await screen.findByRole('list', { name: t('food.day.macros.section') });
      const [carbohydrate, protein, fat] = lineTexts();
      expect(protein).toContain('Proteine: 4 g');
      expect(protein).toContain(t('food.day.macros.incomplete', { without: t('food.nutrient.withoutOne') }));
      expect(carbohydrate).toBe(t('food.day.macros.unknown', { macro: t('nutrient.carbs') }));
      expect(fat).toBe(t('food.day.macros.unknown', { macro: t('nutrient.fat') }));
      expect(carbohydrate).toContain('fără date');
      expect(document.body.textContent ?? '').not.toMatch(/(^|\s)0 g/);
    });

    test('a day with kcal and kJ entries keeps the energy lines separate and macro lines without energy units', async () => {
      const food = fakeFood();
      food.seed({ journalDate: DAY, energyValue: '90', ...grams('10', '5', '2') });
      food.seed({ journalDate: DAY, energyValue: '375', energyUnit: 'kJ', ...grams('1', '1', '1') });
      open(food, route, width);
      await screen.findByRole('list', { name: t('food.day.macros.section') });
      expect(screen.getByText(/Energie înregistrată 90 kcal/)).toBeTruthy();
      expect(screen.getByText(t('food.day.totalKj', { kj: '375' }))).toBeTruthy();
      expect(lineTexts().join(' ')).not.toMatch(/kcal|kJ/);
    });
  });

  test('SCR-011 an empty day says "Nicio intrare" and shows no macro line', async () => {
    open(fakeFood(), `/mancare/${DAY}`, width);
    expect(await screen.findByText(t('food.day.empty'))).toBeTruthy();
    expect(screen.queryByRole('list', { name: t('food.day.macros.section') })).toBeNull();
    expect(screen.queryByText(/Carbohidrați|Proteine|Grăsimi|fără date/)).toBeNull();
  });

  test('SCR-010 an empty day says "Nicio intrare azi." and shows no macro line', async () => {
    open(fakeFood(), '/jurnal', width);
    expect(await screen.findByText(t('journal.food.empty'))).toBeTruthy();
    expect(screen.queryByRole('list', { name: t('food.day.macros.section') })).toBeNull();
    expect(screen.queryByText(/Carbohidrați|Proteine|Grăsimi|fără date/)).toBeNull();
  });
});

describe.each(WIDTHS)('macro breakdown in the SCR-010 summary at %i px', (width) => {
  test.each(['light', 'dark'] as const)(
    'T-193 T-197 a complete kcal day shows grams and a ro-RO share (48, 16 and 36 percent) in the %s theme',
    async (theme) => {
      const food = fakeFood();
      // 30 g carbohydrate, 10 g protein, 10 g fat = 120 + 40 + 90 = 250 kcal of macro energy: 48 %, 16 %, 36 %.
      food.seed({ journalDate: DAY, energyValue: '250', ...grams('30', '10', '10') });
      open(food, '/jurnal', width, theme);
      await screen.findByRole('list', { name: t('food.day.macros.section') });
      const [carbohydrate, protein, fat] = lineTexts();
      expect(carbohydrate).toContain('Carbohidrați: 30 g');
      expect(carbohydrate).toContain(t('food.day.breakdown.share', { percent: formatPercent(48) }));
      expect(protein).toContain(t('food.day.breakdown.share', { percent: formatPercent(16) }));
      expect(fat).toContain(t('food.day.breakdown.share', { percent: formatPercent(36) }));
      expect(screen.queryByText(t('food.day.breakdown.partial'))).toBeNull();
      expect(screen.queryByText(t('food.day.breakdown.kj'))).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  test('T-194 an incomplete day shows the incomplete note and the partial note, shares only over entries with values', async () => {
    const food = fakeFood();
    food.seed({ journalDate: DAY, energyValue: '90', ...grams('10', '10', '10') });
    food.seed({ journalDate: DAY, energyValue: '60', ...grams(null, null, null) });
    open(food, '/jurnal', width);
    await screen.findByRole('list', { name: t('food.day.macros.section') });
    // The same gap on all three macros is said once, under the lines.
    expect(
      screen.getByText(t('food.day.macros.incomplete', { without: t('food.nutrient.withoutOne') })).closest('li'),
    ).toBeNull();
    expect(screen.getByText(t('food.day.breakdown.partial'))).toBeTruthy();
    // 40 + 40 + 90 = 170 kcal: 24 %, 24 %, 53 % (not forced to 100).
    // The percent text holds a no-break space, which the default matcher would normalise away.
    const exact = { normalizer: (text: string) => text };
    expect(screen.getAllByText(t('food.day.breakdown.share', { percent: formatPercent(24) }), exact)).toHaveLength(2);
    expect(screen.getByText(t('food.day.breakdown.share', { percent: formatPercent(53) }), exact)).toBeTruthy();
  });

  test('T-198 any kJ entry shows no percentage and the kJ note, with no error', async () => {
    const food = fakeFood();
    food.seed({ journalDate: DAY, energyValue: '90', ...grams('10', '10', '10') });
    food.seed({ journalDate: DAY, energyValue: '375', energyUnit: 'kJ', ...grams('1', '1', '1') });
    open(food, '/jurnal', width);
    await screen.findByRole('list', { name: t('food.day.macros.section') });
    expect(screen.getByText(t('food.day.breakdown.kj'))).toBeTruthy();
    expect(screen.queryByText(/din energia macronutrienților/)).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(lineTexts()[0]).toContain('Carbohidrați: 11 g');
  });

  test('T-216 an unknown macro reads "fără date" with no share; the others keep theirs', async () => {
    const food = fakeFood();
    food.seed({ journalDate: DAY, energyValue: '100', ...grams(null, '10', '10') });
    open(food, '/jurnal', width);
    await screen.findByRole('list', { name: t('food.day.macros.section') });
    const [carbohydrate, protein, fat] = lineTexts();
    expect(carbohydrate).toBe(t('food.day.macros.unknown', { macro: t('nutrient.carbs') }));
    expect(carbohydrate).not.toContain('%');
    // 40 + 90 = 130 kcal: 31 % protein, 69 % fat.
    expect(protein).toContain(formatPercent(31));
    expect(fat).toContain(formatPercent(69));
  });

  test('the SCR-011 day shows grams without a share (the breakdown is the summary of SCR-010)', async () => {
    const food = fakeFood();
    food.seed({ journalDate: DAY, energyValue: '250', ...grams('30', '10', '10') });
    open(food, `/mancare/${DAY}`, width);
    await screen.findByRole('list', { name: t('food.day.macros.section') });
    expect(screen.queryByText(/din energia macronutrienților/)).toBeNull();
  });
});
