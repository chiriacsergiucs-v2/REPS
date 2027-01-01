// D-729 catch-up for Task 897: the weekly summary's picture (WeeklyScreen, platform/picture.ts) and the drawn history
// line (LineChart). The card holds the screen's lines; a failed capture or share shows the message; points and ticks
// match the series.
import { formatCivilDate, t } from '@reps/i18n';
import { weekStartOfDate } from '@reps/domain-strength';
import { civilDateAt, deviceZone, type Instant } from '@reps/shared/time';
import { ThemeProvider } from '@reps/ui-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';
import { capturedTexts } from './captured.ts';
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
const mockStrength: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-strength', () => {
  const port = () => new Proxy({}, { get: (_t, name: string) => (mockStrength[name] ??= jest.fn()) });
  return { ...jest.requireActual('@reps/domain-strength'), strengthWeekReads: port(), strengthSeriesReads: port() };
});
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
const mockWritten: { uri: string; data: string; options: unknown }[] = [];
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(dir: { uri: string }, name: string) {
      this.uri = `${dir.uri}/${name}`;
    }
    create(): void {}
    writeSync(data: string, options: unknown): void {
      mockWritten.push({ uri: this.uri, data, options });
    }
  },
  Paths: { cache: { uri: 'file:///cache' } },
}));

import { LineChart } from '../../src/features/overview/LineChart.tsx';
import { WeeklyScreen } from '../../src/features/overview/WeeklyScreen.tsx';

const sharing = jest.requireMock<{ isAvailableAsync: jest.Mock; shareAsync: jest.Mock }>('expo-sharing');
const captureRef = jest.requireMock<{ captureRef: jest.Mock }>('react-native-view-shot').captureRef;
const today = civilDateAt(new Date().toISOString() as Instant, deviceZone());
let captured: string[] = [];

beforeEach(() => {
  resetFakes();
  mockWritten.length = 0;
  captured = [];
  captureRef.mockReset().mockImplementation(async (view) => {
    captured = capturedTexts(view);
    return 'UE5H';
  });
  sharing.isAvailableAsync.mockResolvedValue(true);
  sharing.shareAsync.mockResolvedValue(undefined);
  // The screen also reads the single days of the week; this test has none.
  ports.foodSeriesReads.getDailySeries = jest.fn(async () => ok([]));
  mockStrength.getDailySeries = jest.fn(async () => ok([]));
  ports.foodWeekReads.getWeekTotals = jest.fn(async () =>
    ok({
      weekStart: today,
      lines: [
        { unit: 'kcal', totalUnrounded: '1500', entryCount: 2 },
        { unit: 'kJ', totalUnrounded: '900', entryCount: 1 },
      ],
    }),
  );
  mockStrength.getWeekSummary = jest.fn(async () =>
    ok({ weekStart: today, sessionCount: 2, setCount: 9, repCount: 80 }),
  );
});

const save = async () => {
  await renderInSession(<WeeklyScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
  const button = await screen.findByRole('button', { name: t('weekly.picture.save') });
  await act(async () => fireEvent.press(button));
};

describe('Task 897: the weekly picture', () => {
  it('captures a card with the title, the week and the lines of the screen, and shares it as a file', async () => {
    await save();
    // The hidden card is left out of the queries, so these are the screen's own texts.
    const shown = screen.getAllByText(/.+/).map((node) => String(node.props.children));
    const start = shown.indexOf(t('weekly.food.heading'));
    const week = shown.find((text) => text.includes(formatCivilDate(weekStartOfDate(today), 'dayMonth')));
    const notLines = [
      t('weekly.food.heading'),
      t('weekly.strength.heading'),
      t('weekly.picture.save'),
      t('weekly.food.days'),
      t('weekly.strength.done'),
    ];
    const lines = shown.slice(start).filter((text) => !notLines.includes(text));
    // Two food units and the three strength counts.
    expect(lines).toHaveLength(5);
    expect(captured).toEqual([t('weekly.title'), week, ...lines]);
    expect(mockWritten).toEqual([
      { uri: `file:///cache/${t('weekly.picture.file')}.png`, data: 'UE5H', options: { encoding: 'base64' } },
    ]);
    expect(sharing.shareAsync).toHaveBeenCalledWith(
      `file:///cache/${t('weekly.picture.file')}.png`,
      expect.objectContaining({ mimeType: 'image/png' }),
    );
    expect(screen.queryByText(t('weekly.picture.failed'))).toBeNull();
  });

  it.each([
    ['a failed capture', () => captureRef.mockRejectedValue(new Error('x'))],
    ['a failed share', () => sharing.shareAsync.mockRejectedValue(new Error('x'))],
    ['no share sheet', () => sharing.isAvailableAsync.mockResolvedValue(false)],
  ])('%s shows the message', async (_name, fail) => {
    const log = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    fail();
    await save();
    expect(screen.getByText(t('weekly.picture.failed'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('weekly.picture.save') })).toBeEnabled();
    log.mockRestore();
  });
});

type Box = { left: number; top: number; width: number; height: number };

describe('Task 897: the line chart', () => {
  // The preset's window reports a text scale of 2; the geometry below is the one at the system default of 1.
  beforeEach(() => Dimensions.set({ window: { ...Dimensions.get('window'), fontScale: 1 } }));
  const chart = (values: number[]) =>
    render(
      <ThemeProvider>
        <LineChart points={values.map((value, i) => ({ label: `zi-${i}`, value }))} />
      </ThemeProvider>,
    );
  const styles = (match: (style: Box) => boolean) =>
    screen.container
      .queryAll((node) => node.type === 'View' && match((StyleSheet.flatten(node.props.style) ?? {}) as never))
      .map((node) => StyleSheet.flatten(node.props.style) as Box);
  const dots = () => styles((s) => s.width === 6 && s.height === 6);
  const segments = () => styles((s) => s.height === 2);
  const texts = () =>
    screen.getAllByText(/.+/, { includeHiddenElements: true }).map((node) => String(node.props.children));

  it('draws one point per value at its height, joined, with ticks up to a round maximum', async () => {
    await chart([0, 750, 1500]);
    // 1500 rounds up to 2000; three equal steps; then the first and last category.
    expect(texts()).toEqual(['0', '667', '1.333', '2.000', 'zi-0', 'zi-2']);
    // The plot is 144 high from y = 8, and 264 wide from x = 48 at the default width of 320; a dot is 6 wide.
    expect(dots().map((d) => [d.left + 3, d.top + 3])).toEqual([
      [48, 152],
      [180, 98],
      [312, 44],
    ]);
    expect(segments()).toHaveLength(2);
    expect(segments()[0]?.width).toBeCloseTo(Math.hypot(132, 54));
  });

  it('centres a single point and names its category once', async () => {
    await chart([5]);
    expect(texts()).toEqual(['0', '2', '3', '5', 'zi-0']);
    expect(dots().map((d) => d.left + 3)).toEqual([180]);
    expect(segments()).toHaveLength(0);
  });

  it('leaves out a value that is not a number', async () => {
    await chart([1, Number.NaN, 2]);
    expect(dots()).toHaveLength(2);
    expect(segments()).toHaveLength(1);
  });
});
