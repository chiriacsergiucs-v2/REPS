// Tasks 234 and 994 on the phone: the day's reviewed checkbox, the exercise catalog detail and a product's extras.
import { tDayReview } from '@reps/i18n/day-review';
import { tFoodExtras } from '@reps/i18n/food-extras';
import { muscleWords, tExerciseCatalog } from '@reps/i18n/w2strength';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '@reps/ui-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DayReview } from '../../src/features/food/DayReview.tsx';
import { ProductFacts } from '../../src/features/food/ProductFacts.tsx';
import { CatalogDetailSheet } from '../../src/features/strength/ExerciseCatalogDetail.tsx';
import { ACCOUNT_ID, ok } from './harness.tsx';

const mockReviews = { getDayReview: jest.fn(), setDayReviewed: jest.fn(), clearDayReview: jest.fn() };
const mockExtras = jest.fn();
const mockDetail = jest.fn();
jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodDayReviews: {
    getDayReview: (query: unknown) => mockReviews.getDayReview(query),
    setDayReviewed: (input: unknown, meta: unknown) => mockReviews.setDayReviewed(input, meta),
    clearDayReview: (input: unknown, meta: unknown) => mockReviews.clearDayReview(input, meta),
  },
  catalogReads: { readProductExtras: (id: string) => mockExtras(id) },
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  getCatalogExercise: (id: string) => mockDetail(id),
}));
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join('|'),
  runWithPending: (_key: string, _payload: unknown, run: (id: string) => unknown) => run('op'),
}));

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const show = (ui: ReactElement) =>
  render(
    <SafeAreaProvider initialMetrics={inset}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );
const date = '2026-12-28' as never;

it('marks the day and shows the mark only after the database answers it', async () => {
  const mark = { id: 'r', clientId: ACCOUNT_ID, journalDate: date, createdAt: '2026-12-28T10:00:00.000Z' };
  let current: unknown = null;
  mockReviews.getDayReview.mockImplementation(async () => ok(current));
  mockReviews.setDayReviewed.mockImplementation(async () => ((current = mark), ok(mark)));
  await show(<DayReview accountId={ACCOUNT_ID} date={date} online reloadKey={0} />);
  const box = () => screen.getByRole('checkbox', { name: tDayReview('food.dayReview.label') });
  await waitFor(() => expect(box()).not.toBeChecked());
  await fireEvent.press(box());
  await waitFor(() => expect(box()).toBeChecked());
  expect(mockReviews.setDayReviewed).toHaveBeenCalledWith({ date }, { operationId: 'op', accountId: ACCOUNT_ID });
});

it('shows an exercise with its steps, marked unreviewed, and the licence text on request', async () => {
  mockDetail.mockResolvedValue(
    ok({
      id: 'x',
      name: 'Zz',
      source: 'free_exercise_db',
      equipment: [],
      muscles: ['chest'],
      secondaryMuscles: [],
      category: null,
      difficulty: null,
      mechanic: null,
      force: null,
      instructions: ['Pasul unu'],
      instructionsReviewed: false,
      images: [{ licence: 'MIT', attribution: 'Ana', sourceUrl: 'https://example.test/i', base64: 'UklGRg==' }],
    }),
  );
  await show(<CatalogDetailSheet id={'x' as never} name="Zz" onClose={() => undefined} />);
  expect(await screen.findByText('1. Pasul unu')).toBeTruthy();
  expect(screen.getByText(tExerciseCatalog('detail.unreviewed'))).toBeTruthy();
  expect(screen.getByText(new RegExp(String(muscleWords(['chest'])[0])))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: tExerciseCatalog('detail.licenceText') }));
  expect(screen.getByText(/MIT License/)).toBeTruthy();
});

it('reads a product’s extras only when opened and shows the photo credit', async () => {
  mockExtras.mockResolvedValue(
    ok({
      micronutrients: { calcium_mg: 12 },
      images: [{ licence: 'CC0', attribution: 'Ana', sourceUrl: 'https://example.test/p', data: 'UklGRg==' }],
    }),
  );
  await show(<ProductFacts productId="p" name="Iaurt" onPortion={() => undefined} />);
  expect(mockExtras).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: tFoodExtras('food.extras.title') }));
  expect(await screen.findByText(new RegExp(tFoodExtras('food.extras.credit', { author: 'Ana' })))).toBeTruthy();
});

it('a portion button shows the source portion in Romanian and gives its grams with a comma (Task 980)', async () => {
  const onPortion = jest.fn();
  await show(
    <ProductFacts
      productId="p"
      name="Iaurt"
      facts={{ portions: [{ label: '1 serving', grams: 12.5 }] }}
      onPortion={onPortion}
    />,
  );
  await fireEvent.press(screen.getByRole('button', { name: /porție/ }));
  expect(onPortion).toHaveBeenCalledWith('12,5');
});
