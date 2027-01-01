// Audit batch C (S12, S27, S28; test-gaps "Goal audit batch C"): the screens that show a count word it in Romanian for
// one, a few (2) and 20 or more, which takes "de". tests/ui/plural-wiring.test.ts checks the source; this checks the
// words on the screen.
import { render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import { tRecipe } from '@reps/i18n/food-recipe';
import { tTrends } from '@reps/i18n/trends';
import type { CatalogProduct, LibraryRecipe, Recipe, RecipeNutrition } from '@reps/domain-food';
import { CATALOG_PAGE } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { FoodPart, StrengthPart } from '../../../apps/web/src/app/routes/week-parts.tsx';
import { catalogReads, foodFavourites, foodLibrary, foodRecipes } from '@reps/domain-food';
import { UndoImport } from '../../../apps/web/src/domains/transfer/ui/UndoImport.tsx';
import { fakeFood } from '../fakes/food.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import {
  chooseFile,
  chooseFormat,
  continueButton,
  csvFile,
  mapColumns,
  renderTransfer,
  resetTransfer,
} from '../transfer/transfer-render.tsx';
import '../modules/all.ts';
import '../modules/strength.ts';
import '../modules/transfer.ts';

const mocks = vi.hoisted(() => ({
  getDailySeries: vi.fn(),
  getNutrientSeries: vi.fn(),
  getWeekProgress: vi.fn(),
  locations: vi.fn(),
}));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodSeriesReads: { getDailySeries: mocks.getDailySeries, getNutrientSeries: mocks.getNutrientSeries },
  foodBudget: { getWeekProgress: mocks.getWeekProgress, setWeeklyBudget: vi.fn() },
}));
vi.mock('../../../apps/web/src/domains/strength/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  backendEquipmentTags: { locations: mocks.locations },
}));

beforeEach(() => {
  window.localStorage.clear();
  mocks.getWeekProgress
    .mockReset()
    .mockImplementation(async (weekStart: CivilDate) => ok({ weekStart, budget: null, subtotals: [] }));
});
afterEach(() => vi.restoreAllMocks());

const DAY = '2026-12-08';
const uuid = (n: number) => `cccccccc-4444-4000-8000-${String(n).padStart(12, '0')}` as Uuid;

describe('counts on screen: one, a few, twenty or more', () => {
  test.each([
    [1, '1 intrare fără valoare'],
    [2, '2 intrări fără valoare'],
    [20, '20 de intrări fără valoare'],
  ])('S28 the food day with %i entries lacking a macro', async (count, words) => {
    const food = fakeFood();
    const protein = (value: string | null) => ({ proteinPerBasis: value as Decimal | null });
    food.seed({ journalDate: DAY, energyValue: '90', ...protein('4') });
    for (let i = 0; i < count; i += 1) food.seed({ journalDate: DAY, energyValue: '10', ...protein(null) });
    renderApp({ route: `/mancare/${DAY}`, account: CLIENT, data: { food } });
    const list = await screen.findByRole('list', { name: t('food.day.macros.section') });
    expect(list.textContent).toContain(t('food.day.macros.incomplete', { without: words }));
  });

  test.each([
    ['2026-12-13', 'în 1 zi rămasă.'],
    ['2026-12-12', 'în 2 zile rămase.'],
  ])('S27 the budget on %s says how many days are left', async (today, words) => {
    mocks.getWeekProgress.mockImplementation(async (weekStart: CivilDate) =>
      ok({ weekStart, budget: { energyKcal: '14000', effectiveFrom: weekStart, revision: 1 }, subtotals: [] }),
    );
    renderApp({ route: '/mancare/obiective', account: CLIENT, now: `${today}T10:00:00.000Z` });
    const budget = await screen.findByRole('region', { name: t('food.budget.title') });
    await waitFor(() => expect(budget.textContent).toContain(words));
  });

  test('S12 a full catalogue page says "primele 50 de produse"', async () => {
    const product = (n: number) =>
      ({
        id: uuid(n),
        source: 'open_food_facts',
        sourceCode: String(n),
        name: `Iaurt ${n}`,
        gtin: null,
        energyKcalPer100g: '60',
        proteinPer100g: null,
        fatPer100g: null,
        carbohydratePer100g: null,
        fetchedAt: '2026-12-01T00:00:00.000Z',
      }) as unknown as CatalogProduct;
    vi.spyOn(catalogReads, 'searchCatalog').mockImplementation(async () =>
      ok(Array.from({ length: CATALOG_PAGE }, (_, i) => product(i))),
    );
    vi.spyOn(foodFavourites, 'listFavourites').mockImplementation(async () => ok([]));
    const { user } = renderApp({ route: '/mancare/cauta', account: CLIENT });
    await user.type(await screen.findByRole('textbox', { name: t('food.catalog.search.label') }), 'iaurt{Enter}');
    expect(await screen.findByText('Sunt afișate primele 50 de produse. Scrie mai mult din nume.')).toBeTruthy();
  });

  test.each([
    [1, '1 intrare', '1 antrenament', '1 set', '1 repetare'],
    [2, '2 intrări', '2 antrenamente', '2 seturi', '2 repetări'],
    [20, '20 de intrări', '20 de antrenamente', '20 de seturi', '20 de repetări'],
  ])('the weekly food and strength lines with %i', (n, entries, sessions, sets, reps) => {
    const weekStart = '2026-12-07' as CivilDate;
    render(
      <>
        <FoodPart
          state={
            {
              status: 'ready',
              value: { weekStart, lines: [{ unit: 'kcal', totalUnrounded: '100' as Decimal, entryCount: n }] },
            } as never
          }
        />
        <StrengthPart state={{ status: 'ready', value: { sessionCount: n, setCount: n, repCount: n } } as never} />
      </>,
    );
    const lines = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(lines[0]).toContain(entries);
    expect(lines.slice(1)).toEqual([sessions, sets, reps].map((words) => expect.stringContaining(words)));
  });

  test('training places count their equipment tags', async () => {
    const tags = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`);
    mocks.locations.mockImplementation(async () =>
      ok([1, 2, 20].map((n) => ({ id: uuid(n), name: `Sala ${n}`, revision: 1, equipmentTags: tags(n) }))),
    );
    renderStrength({ route: '/antrenamente/locuri', strength: fakeStrength() });
    expect(await screen.findByText('1 etichetă de echipament')).toBeTruthy();
    expect(screen.getByText('2 etichete de echipament')).toBeTruthy();
    expect(screen.getByText('20 de etichete de echipament')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: tPlaces('strength.location.title') })).toBeTruthy();
    await resetStrength();
  });

  test.each([
    [1, '1 porție'],
    [2, '2 porții'],
    [20, '20 de porții'],
  ])('a recipe of %i portions says so on its screen', async (portions, words) => {
    const id = uuid(1);
    vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () =>
      ok([
        { id, name: 'Pilaf', batchWeightGrams: '600', ingredients: [], sourceUrl: null, revision: 1 },
      ] as unknown as Recipe[]),
    );
    vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () =>
      ok({
        portions,
        energyUnit: 'kcal',
        energy: '250',
        protein: null,
        fat: null,
        carbohydrate: null,
      } as unknown as RecipeNutrition),
    );
    vi.spyOn(foodRecipes, 'getPer100g').mockImplementation(async () => ok(null));
    vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok([]));
    renderApp({ route: `/mancare/reteta/${id}`, account: CLIENT });
    expect(await screen.findByText(`Valori pentru o porție. Rețeta are ${words}.`)).toBeTruthy();
  });

  test('the recipe library counts the portions of each recipe', async () => {
    const recipe = (portions: number) =>
      ({
        id: uuid(portions),
        title: `Supa ${portions}`,
        portions,
        energyPerPortion: '300',
        energyUnit: 'kcal',
        cookMinutes: null,
        costLevel: null,
        steps: [],
        ingredients: [],
      }) as unknown as LibraryRecipe;
    vi.spyOn(foodLibrary, 'search').mockImplementation(async () => ok([1, 2, 20].map(recipe)));
    const { user } = renderApp({ route: '/mancare/retete', account: CLIENT });
    await user.type(await screen.findByRole('textbox', { name: tRecipe('food.library.search') }), 'supa');
    await user.click(screen.getByRole('button', { name: tRecipe('food.library.searchAction') }));
    await screen.findByRole('link', { name: /Supa 20/ });
    const text = document.body.textContent ?? '';
    for (const words of ['1 porție ·', '2 porții ·', '20 de porții ·']) expect(text).toContain(words);
  });

  test('the trends period counts days: "zile" for 7, "de zile" for 30', async () => {
    mocks.getDailySeries.mockImplementation(async () =>
      ok([
        {
          totals: {
            journalDate: DAY,
            lines: [{ unit: 'kcal', totalUnrounded: '2000' as Decimal, entryCount: 1 }],
          },
          macros: { journalDate: DAY, lines: [] },
        },
      ]),
    );
    const { user } = renderApp({ route: '/mancare/tendinte', account: CLIENT });
    const group = await screen.findByRole('group', { name: t('charts.range') });
    await user.click(within(group).getByRole('button', { name: t('charts.range.7') }));
    expect(await screen.findByText('1 din 7 zile')).toBeTruthy();
    await user.click(within(group).getByRole('button', { name: t('charts.range.30') }));
    expect(await screen.findByText('1 din 30 de zile')).toBeTruthy();
    expect(screen.getByText(tTrends('food.trends.loggedNote'))).toBeTruthy();
  });

  test('the undo preview counts the sets of each session', async () => {
    const session = (n: number) => ({ sessionId: uuid(n), sessionDate: '2026-04-03' as CivilDate, setCount: n });
    const undo = {
      previewUndo: vi.fn(async () => ok({ removable: [1, 2, 20].map(session), protectedSessions: [] })),
      undoImport: vi.fn(),
    };
    render(
      <UndoImport
        ctx={{ accountId: CLIENT.id, online: true } as never}
        undo={undo as never}
        batchId={uuid(9)}
        sessionIds={[uuid(1)]}
      />,
    );
    screen.getByRole('button', { name: t('import.undo.action') }).click();
    const items = await screen.findAllByRole('listitem');
    expect(items.map((li) => li.textContent?.split(' · ')[1])).toEqual(['1 set', '2 seturi', '20 de seturi']);
  });

  test('the import counts the rows of each exercise label', async () => {
    const rows = (label: string, n: number) => `12.11.2026;${label};40;kg;8\n`.repeat(n);
    const { user } = renderTransfer({ transfer: fakeTransfer() });
    await chooseFile(user, csvFile(rows('Unu', 1) + rows('Doi', 2) + rows('Multe', 20)));
    await chooseFormat(user, {
      delimiter: t('import.delimiter.semicolon'),
      dateOrder: t('import.date.dmy'),
      decimal: t('import.decimal.comma'),
    });
    await user.click(continueButton());
    await mapColumns(user, { date: 1, exercise: 2, load: 3, unit: 4, reps: 5 });
    await user.click(continueButton());
    for (const [label, words] of [
      ['Unu', '1 rând'],
      ['Doi', '2 rânduri'],
      ['Multe', '20 de rânduri'],
    ] as const) {
      expect(within(await screen.findByRole('group', { name: label })).getByText(words)).toBeTruthy();
    }
    await resetTransfer();
  });
});
