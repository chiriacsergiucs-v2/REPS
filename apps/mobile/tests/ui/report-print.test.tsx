// D-729 catch-up for Task 896: printing the native nutrition report (report-html.ts, platform/print.ts). The HTML holds
// the screen's values, escaped, and names no address; closing the dialog shows no error, a failure does.
import { t, type MessageKey } from '@reps/i18n';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { ports, resetFakes } from './catchup-food-mocks.ts';

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
    discardImportDraft: jest.fn(async () => undefined),
    discardSentImport: jest.fn(async () => undefined),
  },
  clearImportSession: jest.fn(),
}));
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);
/** Texts a test replaces, to put markup characters into the document. */
const mockText: Record<string, string> = {};
jest.mock('@reps/i18n', () => {
  const actual = jest.requireActual('@reps/i18n');
  return { ...actual, t: (key: string, params?: unknown) => mockText[key] ?? actual.t(key, params) };
});

import { NutritionReportScreen } from '../../src/features/food/NutritionReportScreen.tsx';

const printAsync = jest.requireMock<{ printAsync: jest.Mock }>('expo-print').printAsync;
const today = new Date().toISOString().slice(0, 10);

beforeEach(() => {
  resetFakes();
  for (const key of Object.keys(mockText)) Reflect.deleteProperty(mockText, key);
  printAsync.mockReset().mockResolvedValue(undefined);
  ports.foodSeriesReads.getDailySeries = jest.fn(async () =>
    ok([
      {
        totals: {
          journalDate: today,
          lines: [
            { unit: 'kcal', totalUnrounded: '1834.6', entryCount: 2 },
            { unit: 'kJ', totalUnrounded: '900', entryCount: 1 },
          ],
        },
        macros: {
          journalDate: today,
          lines: [
            { macro: 'carbohydrate', total: '210.5', entriesWithValue: 2, entriesWithout: 0 },
            { macro: 'protein', total: '80', entriesWithValue: 1, entriesWithout: 1 },
            { macro: 'fat', total: null, entriesWithValue: 0, entriesWithout: 2 },
          ],
        },
      },
    ]),
  );
  ports.foodSeriesReads.getNutrientSeries = jest.fn(async () =>
    ok([{ journalDate: today, lines: [{ nutrient: 'fibre', total: '12', entriesWithValue: 1, entriesWithout: 1 }] }]),
  );
});

const press = async (key: MessageKey) => fireEvent.press(await screen.findByRole('button', { name: t(key) }));
const report = async () => {
  await renderInSession(<NutritionReportScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
  await press('food.report.show');
  await screen.findByRole('button', { name: t('food.report.print') });
};
const print = async () => {
  await act(async () => press('food.report.print'));
};
const html = () => (printAsync.mock.calls[0]?.[0] as { html: string }).html;
/** The text of every element of the document, a `<br>` separating two. */
const cells = () =>
  html()
    .replace(/<style>.*<\/style>/, '')
    .split(/<[^>]*>/)
    .filter(Boolean);

describe('Task 896: the printed report', () => {
  it('holds every value the screen shows, and names no address', async () => {
    await report();
    await print();
    const all = screen.getAllByText(/.+/).map((node) => String(node.props.children));
    // The preview runs from the line after the show button to the note; the print button is below it.
    const preview = all.slice(all.indexOf(t('food.report.show')) + 1, all.indexOf(t('food.report.note')) + 1);
    const energy = (value: string, unit: string) => t('food.report.energyCell', { value, unit });
    for (const value of [
      energy('1.835', t('food.unit.kcal')),
      energy('900', t('food.unit.kJ')),
      t('food.report.incomplete', { value: '80' }),
      t('food.report.unknown'),
    ])
      expect(preview.some((text) => text.includes(value))).toBe(true);
    // A macro line is "name: value" on the screen, a column head and a cell in the document.
    const macros = ['carbohydrate', 'protein', 'fat'].map((m) => `${t(`food.report.col.${m}` as MessageKey)}: `);
    // The averages line joins the three macros with " · "; each is again "name: value".
    const values = preview.flatMap((text) =>
      macros.some((m) => text.startsWith(m)) ? text.split(' · ').flatMap((part) => part.split(': ')) : [text],
    );
    expect(values).toContain('210,5');
    const printed = cells();
    for (const value of values) expect(printed).toContain(value);
    expect(html()).not.toMatch(/https?:|\/\/|src=|href=|url\(|@import|<link|<script/i);
  });

  it('escapes markup characters in every text', async () => {
    const raw = `<img src="x" alt='y'>&`;
    const safe = '&lt;img src=&quot;x&quot; alt=&#39;y&#39;&gt;&amp;';
    const keys = [
      'food.report.title',
      'food.report.col.date',
      'food.report.energyCell',
      'food.report.unknown',
      'food.report.nutrientIncomplete',
      'food.report.note',
    ];
    for (const key of keys) mockText[key] = raw;
    await report();
    await print();
    expect(html()).not.toContain('<img');
    // Title, column head, two energy lines, the unknown macro and its average, the nutrient and the note.
    expect(html().split(safe)).toHaveLength(keys.length + 3);
  });

  it.each([
    ['closing the dialog shows no error', Object.assign(new Error('closed'), { code: 'ERR_PRINT_INCOMPLETE' }), false],
    ['a failure shows the error', new Error('no printer'), true],
  ])('%s', async (_name, error, shows) => {
    const log = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    printAsync.mockRejectedValue(error);
    await report();
    await print();
    expect(printAsync).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(t('error.generic')) !== null).toBe(shows);
    expect(screen.getByRole('button', { name: t('food.report.print') })).toBeEnabled();
    log.mockRestore();
  });
});
