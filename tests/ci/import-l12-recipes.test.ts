// Tasks 931 and 941: the L-12 recipe import's parsing, finished weights, ingredient proxies, computed dish values and
// the 25 % energy guard. The text and the numbers are invented; nothing of the source document is used. A changed layout
// fails or skips, never guesses.
import { describe, expect, test } from 'vitest';
import {
  catalogRows,
  computed,
  ingredientTable,
  parse,
  parseRecipe,
  portionGrams,
  sentenceCase,
} from '../../scripts/ops/import-l12-recipes.mjs';

/** A line of the table's right column (finished weight). */
const right = (text: string) => ' '.repeat(65) + text;
const ingredient = (name: string, unit: string, quantity: string) => `- ${name}    ${unit}    ${quantity}`;

const recipe = (...extra: string[]) => [
  'Materii prime',
  ingredient('Zzfaina', 'kg', '1,5'),
  ingredient('Zzulei', 'mL.', '100'),
  ingredient('Zzou', 'buc', '2'),
  ...extra,
  'Calorii: 400 cal/porție',
  'Proces tehnologic:',
  'Se amesteca zz',
  'pana la capat.',
  '',
  'Se serveste.',
  '12',
];

describe('Task 931 L-12 parsing', () => {
  test('a complete recipe is read, with quantities in g, mL and pieces', () => {
    const { recipe: read } = parseRecipe({ title: 'ZZ SUPA', lines: recipe(right('200 g')) });
    expect(read).toEqual({
      title: 'ZZ SUPA',
      portions: 10,
      energyPerPortion: 400,
      portionGrams: 200,
      ingredients: [
        { foodName: 'Zzfaina', quantity: 1500, measure: 'g' },
        { foodName: 'Zzulei', quantity: 100, measure: 'mL' },
        { foodName: 'Zzou', quantity: 2, measure: 'piece' },
      ],
      steps: ['Se amesteca zz pana la capat.', 'Se serveste.'],
    });
  });

  const energy = 'Calorii: 400 cal/porție';
  const flour = ingredient('Zzfaina', 'g', '100');
  test.each([
    ['noEnergy', [flour, 'Se amesteca.']],
    ['unitNotMassOrVolume', [ingredient('Zzverdeata', 'legatura', '2'), energy, 'Pas.']],
    ['ingredientNotRead', ['- zz sare dupa gust', energy, 'Pas.']],
    ['ingredientNotRead', [ingredient('Zzsare', 'g', '0'), energy, 'Pas.']],
    ['noIngredients', [energy, 'Pas.']],
    ['noSteps', [flour, energy, 'Proces tehnologic:']],
    ['energyNotRead', [flour, 'Calorii: variabile', 'Pas.']],
  ])('an unclear block is skipped as %s, never completed', (skip, lines) => {
    expect(parseRecipe({ title: 'ZZ', lines })).toEqual({ skip });
  });

  test('energy per weight makes a dish, per 100 g; a doubtful pasta value is skipped', () => {
    const lines = [flour, 'Calorii: 500 cal/200 g'];
    expect(parseRecipe({ title: 'ZZ PAINE', lines })).toMatchObject({
      dish: { energyKcalPer100g: 250, portionGrams: null },
    });
    expect(parseRecipe({ title: 'PASTE ZZ', lines })).toEqual({ skip: 'doubtfulEnergy' });
  });

  test('only the numbered titles of annex 9 with a table are blocks; a repeated title is counted once', () => {
    const block = (title: string) => [title, ...recipe()];
    const text = [
      ...block('1. ZZ DINAINTE'),
      'ANEXA Nr. 9',
      ...block('1. ZZ SUPA'),
      ...block('2. ZZ SUPA'),
      '3. ZZ FARA TABEL',
      'CAPITOLUL II',
    ].join('\n');
    const read = parse(text);
    expect(read.found).toBe(2);
    expect(read.recipes.map((r) => [r.sourceCode, r.source])).toEqual([['ZZ SUPA', 'ro_army_l12']]);
    expect(read.skipped).toEqual({ duplicateTitle: 1 });
  });

  // Audit fc4 B6 (COR-10): a repeated dish title is counted like a repeated recipe title.
  test('a repeated dish title is kept once and counted as duplicate', () => {
    const dishBlock = (title: string) => [
      title,
      'Materii prime',
      ingredient('Zzfaina', 'g', '100'),
      'Calorii: 500 cal/200 g',
    ];
    const read = parse(['ANEXA Nr. 9', ...dishBlock('1. ZZ PAINE'), ...dishBlock('2. ZZ PAINE')].join('\n'));
    expect(read.dishes.map((d) => d.title)).toEqual(['ZZ PAINE']);
    expect(read.skipped).toEqual({ duplicateTitle: 1 });
  });

  test('a document without annex 9 fails', () => {
    expect(() => parse('1. ZZ SUPA\nMaterii prime')).toThrow('annex 9');
  });
});

describe('Task 941 finished weights', () => {
  test.each([
    ['one total', [right('350 g')], 350],
    ['parts that all state grams', [right('- zz 200 g'), right('- zz 50 g')], 250],
    ['two totals', [right('350 g'), right('100 g')], null],
    ['a part without grams', [right('- zz 200 g'), right('- zz o felie')], null],
    ['no right column', ['- Zzfaina    g    100'], null],
  ])('%s', (_name, lines, grams) => {
    expect(portionGrams(lines)).toBe(grams);
  });
});

// ingredient, g per mL, g per piece, kcal, protein, fat, carbohydrate (invented values).
const table = ingredientTable(
  [
    '# comment',
    'zzfaina\t\t\t364\t10\t1\t76',
    'zzulei\t0.9\t\t884\t0\t100\t0',
    'zzou\t\t50\t143\t12.6\t9.5\t0.7',
    'zzapa\t\t\t100\t\t0\t0',
  ].join('\n'),
);
const dish = {
  title: 'ZZ',
  portionGrams: 200,
  energyPerPortion: 460,
  ingredients: [
    { foodName: 'Zzfaina', quantity: 1000, measure: 'g' },
    { foodName: 'Zzulei', quantity: 100, measure: 'mL' },
    { foodName: 'Zzou', quantity: 2, measure: 'piece' },
  ],
};

describe('Task 941 computed dish values', () => {
  test('weights per mL and per piece give the values per 100 g; the energy stays the one the source states', () => {
    expect(computed(dish, table)).toEqual({
      energyKcalPer100g: 230,
      proteinPer100g: 5.6,
      fatPer100g: 5.5,
      carbohydratePer100g: 38,
    });
  });

  // 1000 g at 100 kcal per 100 g in ten portions of 100 g computes to exactly 100 kcal per 100 g.
  const simple = (stated: number) =>
    computed(
      {
        portionGrams: 100,
        energyKcalPer100g: stated,
        ingredients: [{ foodName: 'zzx', quantity: 1000, measure: 'g' }],
      },
      ingredientTable('zzx\t\t\t100\t1\t1\t1'),
    );
  test.each([
    [80, true],
    [79, false],
    [133, true],
    [134, false],
  ])('stated %s kcal against a computed 100 passes the 25 %% guard: %s', (stated, passes) => {
    expect(simple(stated) !== null).toBe(passes);
  });

  test.each([
    ['no finished weight', { ...dish, portionGrams: null }],
    ['an unknown ingredient', { ...dish, ingredients: [{ foodName: 'zznou', quantity: 1, measure: 'g' }] }],
    ['no weight per mL', { ...dish, ingredients: [{ foodName: 'zzfaina', quantity: 1, measure: 'mL' }] }],
    ['no weight per piece', { ...dish, ingredients: [{ foodName: 'zzulei', quantity: 1, measure: 'piece' }] }],
    ['an unknown nutrient', { ...dish, ingredients: [{ foodName: 'zzapa', quantity: 1, measure: 'g' }] }],
  ])('%s gives nothing', (_name, input) => {
    expect(computed(input, table)).toBeNull();
  });

  test('the catalog takes computed values, and a dish with stated energy per weight keeps unknown nutrients null', () => {
    const unknown = [{ foodName: 'zznou', quantity: 1, measure: 'g' }];
    const rows = catalogRows(
      [dish, { ...dish, title: 'ZZ RETETA', ingredients: unknown }],
      [{ title: 'ZZ PAINE', energyKcalPer100g: 250, portionGrams: null, ingredients: unknown }],
      table,
      'now',
    );
    expect(rows.map((r) => [r.source, r.sourceCode, r.energyKcalPer100g, r.proteinPer100g])).toEqual([
      ['curated', 'ro_army_l12:ZZ', 230, 5.6],
      ['curated', 'ro_army_l12:ZZ PAINE', 250, null],
    ]);
  });
});

describe('sentence-case titles', () => {
  test('a title printed in capitals is shown in sentence case, Romanian letters included', () => {
    expect(sentenceCase('ZZ SUPĂ DE ȘTEVIE')).toBe('Zz supă de ștevie');
    expect(sentenceCase('ȘNIȚEL ZZ')).toBe('Șnițel zz');
    expect(sentenceCase('')).toBe('');
  });
});
