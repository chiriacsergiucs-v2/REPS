// Tasks 251, 259 and 268 (F-005 catalog search, F-008 favourite foods, F-104 Food ratings): the search body, the star
// and the rating control, rendered directly with fake ports. A failed save keeps what is stored and says why (QG-15).
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import type { CatalogProduct, FoodFavourites, FoodRatings } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { CatalogSearch } from '../../../apps/web/src/domains/food/ui/CatalogSearch.tsx';
import { RatingControl } from '../../../apps/web/src/domains/food/ui/RatingControl.tsx';

const ME = 'me' as AccountId;
const product = (id: string, name: string, over: Partial<CatalogProduct> = {}) =>
  ({
    id: id as Uuid,
    source: 'open_food_facts',
    sourceCode: id,
    name,
    gtin: null,
    energyKcalPer100g: '60',
    proteinPer100g: null,
    fatPer100g: null,
    carbohydratePer100g: null,
    fetchedAt: '2026-12-01T00:00:00.000Z',
    ...over,
  }) as CatalogProduct;
const ok = <T,>(value: T) => ({ ok: true as const, value });
const fail = (kind: string) => ({ ok: false as const, error: { kind } as never });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

function searchFor(text: string) {
  fireEvent.change(screen.getByLabelText(t('food.catalog.search.label')), { target: { value: text } });
  press(t('food.catalog.search.submit'));
}

describe('catalog search', () => {
  test('a query that is too short is not sent', () => {
    const searchCatalog = vi.fn();
    render(<CatalogSearch reads={{ searchCatalog }} onPick={vi.fn()} />);
    searchFor('a');
    expect(screen.getByText(t('food.catalog.search.short'))).toBeTruthy();
    expect(searchCatalog).not.toHaveBeenCalled();
  });

  test('a choice hands over the product; an unknown energy is said and Open Food Facts is credited', async () => {
    const found = product('p1', 'Iaurt sintetic', { energyKcalPer100g: null });
    const onPick = vi.fn();
    render(<CatalogSearch reads={{ searchCatalog: vi.fn(async () => ok([found])) }} onPick={onPick} />);
    searchFor('iaurt');
    fireEvent.click(await screen.findByRole('button', { name: 'Iaurt sintetic' }));
    expect(onPick).toHaveBeenCalledWith(found);
    expect(screen.getByText(new RegExp(t('food.catalog.search.noEnergy')))).toBeTruthy();
    expect(screen.getByText(t('food.catalog.attribution'))).toBeTruthy();
  });

  test('a failed search offers a retry, and no match is said', async () => {
    const searchCatalog = vi.fn().mockResolvedValueOnce(fail('offline')).mockResolvedValue(ok([]));
    render(<CatalogSearch reads={{ searchCatalog }} onPick={vi.fn()} />);
    searchFor('iaurt');
    fireEvent.click(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(t('food.catalog.search.none'))).toBeTruthy();
    expect(searchCatalog).toHaveBeenCalledTimes(2);
  });
});

// Task 270 (PT-522, F-105 Verified-foods filter).
describe('verified-only filter', () => {
  test('the toggle asks again for verified foods, and the badge is text', async () => {
    const found = product('p1', 'Iaurt sintetic', { verification: 'verified' });
    const searchCatalog = vi.fn(async () => ok([found]));
    render(<CatalogSearch reads={{ searchCatalog }} onPick={vi.fn()} />);
    searchFor('iaurt');
    expect(await screen.findByText(t('food.catalog.verified'))).toBeTruthy();
    expect(searchCatalog).toHaveBeenLastCalledWith('iaurt', false);
    const toggle = screen.getByRole<HTMLInputElement>('checkbox', { name: t('food.catalog.verifiedOnly') });
    fireEvent.click(toggle);
    expect(toggle.checked).toBe(true);
    await waitFor(() => expect(searchCatalog).toHaveBeenLastCalledWith('iaurt', true));
  });
});

describe('favourite star and filter', () => {
  const marked = product('p1', 'Iaurt sintetic');
  const favourites = (setFavourite: FoodFavourites['setFavourite']): FoodFavourites => ({
    listFavourites: async () =>
      ok([{ catalogProductId: marked.id, personalFoodId: null, taggedAt: '2026-12-01', product: marked }]),
    setFavourite,
  });
  const open = (setFavourite: FoodFavourites['setFavourite'], online = true) =>
    render(
      <CatalogSearch
        reads={{ searchCatalog: vi.fn() }}
        onPick={vi.fn()}
        marks={{ favourites: favourites(setFavourite), accountId: ME, online }}
      />,
    );
  const remove = tFoodMarks('food.favourite.remove', { name: 'Iaurt sintetic' });

  test('the filter lists the favourites without a search, and a failed removal keeps the star', async () => {
    const setFavourite = vi.fn(async () => fail('unconfirmed'));
    open(setFavourite);
    fireEvent.click(screen.getByLabelText(tFoodMarks('food.favourite.only')));
    const list = await screen.findByRole('list', { name: tFoodMarks('food.favourite.list') });
    fireEvent.click(within(list).getByRole('button', { name: remove }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: remove })).toBeTruthy();
    expect(setFavourite).toHaveBeenCalledWith(
      { reference: { catalogProductId: 'p1' }, on: false },
      expect.objectContaining({ accountId: ME }),
    );
  });

  test('offline nothing is sent and the reason is said', async () => {
    const setFavourite = vi.fn();
    open(setFavourite, false);
    fireEvent.click(screen.getByLabelText(tFoodMarks('food.favourite.only')));
    fireEvent.click(await screen.findByRole('button', { name: remove }));
    expect(screen.getByRole('alert').textContent).toBe(t('error.offlineWrite'));
    expect(setFavourite).not.toHaveBeenCalled();
  });
});

describe('rating control', () => {
  const reference = { catalogProductId: 'p1' as Uuid };
  const radio = (value: number) =>
    screen.findByRole('radio', { name: tFoodMarks('food.rating.value', { value: String(value) }) });
  const open = (setRating: FoodRatings['setRating'], online = true) =>
    render(
      <RatingControl
        ratings={{ getRating: async () => ok(null), setRating }}
        accountId={ME}
        online={online}
        reference={reference}
      />,
    );
  const operationId = (mock: ReturnType<typeof vi.fn>, n: number) =>
    (mock.mock.calls[n]?.[1] as { operationId: string }).operationId;

  test('a save that was not confirmed says so and its retry is the same command', async () => {
    const setRating = vi
      .fn()
      .mockResolvedValueOnce(fail('unconfirmed'))
      .mockResolvedValue(ok({ rating: 4 }));
    open(setRating);
    fireEvent.click(await radio(4));
    fireEvent.click(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(tFoodMarks('food.rating.saved'))).toBeTruthy();
    expect(setRating).toHaveBeenCalledTimes(2);
    expect(operationId(setRating, 1)).toBe(operationId(setRating, 0));
  });

  test('two choices are saved one after the other, so the last one wins', async () => {
    let first!: () => void;
    const setRating = vi
      .fn()
      .mockImplementationOnce(() => new Promise((resolve) => (first = () => resolve(ok({ rating: 2 })))))
      .mockResolvedValue(ok({ rating: 5 }));
    open(setRating);
    fireEvent.click(await radio(2));
    fireEvent.click(await radio(5));
    await waitFor(() => expect(setRating).toHaveBeenCalledTimes(1));
    first();
    await waitFor(() => expect(setRating).toHaveBeenCalledTimes(2));
    expect(setRating.mock.calls[1]?.[0]).toEqual({ reference, rating: 5 });
  });

  test('offline nothing is sent', async () => {
    const setRating = vi.fn();
    open(setRating, false);
    fireEvent.click(await radio(3));
    expect(screen.getByRole('alert').textContent).toBe(t('error.offlineWrite'));
    expect(setRating).not.toHaveBeenCalled();
  });
});
