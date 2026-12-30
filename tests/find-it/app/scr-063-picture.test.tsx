// SCR-063 save as picture (Task 223, PF-052) at 390 and 1280 px: with `navigator.share` and `canShare` stubbed the
// picture is shared as one PNG file; without them it downloads; no network call is made; the picture holds only the
// owner's lines, in Romanian. jsdom has no canvas, so `getContext` records what is drawn and `toBlob` returns a PNG blob
// (T-181 for logs: the console stays silent).
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';

const reads = vi.hoisted(() => ({
  food: { getWeekTotals: vi.fn() },
  strength: { getWeekSummary: vi.fn() },
}));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodWeekReads: reads.food,
}));
vi.mock('../../../apps/web/src/domains/strength/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  strengthWeekReads: reads.strength,
}));

const drawn: string[] = [];
let fetchSpy: ReturnType<typeof vi.spyOn>;
let consoleSpies: ReturnType<typeof vi.spyOn>[];
const downloads: { name: string; href: string }[] = [];

function setShare(share: unknown, canShare: unknown): void {
  Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: share });
  Object.defineProperty(navigator, 'canShare', { configurable: true, writable: true, value: canShare });
}

beforeEach(() => {
  drawn.length = 0;
  downloads.length = 0;
  reads.food.getWeekTotals
    .mockReset()
    .mockImplementation(async (week: CivilDate) =>
      ok({ weekStart: week, lines: [{ unit: 'kcal', totalUnrounded: '1850' as Decimal, entryCount: 12 }] }),
    );
  reads.strength.getWeekSummary
    .mockReset()
    .mockImplementation(async (week: CivilDate) =>
      ok({ weekStart: week, sessionCount: 3, setCount: 24, repCount: 196 }),
    );
  const context = {
    font: '',
    fillStyle: '',
    textBaseline: '',
    measureText: (text: string) => ({ width: text.length * 10 }),
    fillRect: () => undefined,
    fillText: (text: string) => void drawn.push(text),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) =>
    callback(new Blob(['png-bytes'], { type: 'image/png' })),
  );
  URL.createObjectURL = vi.fn(() => 'blob:summary');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push({ name: this.download, href: this.href });
  });
  fetchSpy = vi.spyOn(globalThis, 'fetch');
  consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
    vi.spyOn(console, level).mockImplementation(() => undefined),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'canShare');
});

describe.each(WIDTHS)('SCR-063 save as picture at %i px', (width) => {
  test('T-181 with share and canShare the picture is shared as one PNG file; no network call, no log', async () => {
    const share = vi.fn(async () => undefined);
    const canShare = vi.fn(() => true);
    setShare(share, canShare);
    const { user } = renderApp({ route: '/saptamana', width, account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t('weekly.picture.save') }));
    expect(await screen.findByText(t('weekly.picture.shared'))).toBeTruthy();
    expect(share).toHaveBeenCalledTimes(1);
    const data = (share.mock.calls[0] as unknown as [ShareData])[0];
    expect(data.files).toHaveLength(1);
    expect(data.files?.[0]?.type).toBe('image/png');
    expect(data.files?.[0]?.name).toBe(`${t('weekly.picture.file')}.png`);
    expect(data.title).toBe(t('weekly.title'));
    expect(downloads).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();
    for (const spy of consoleSpies) expect(spy).not.toHaveBeenCalled();
  });

  test('without share the picture downloads as a PNG with the Romanian file name; no network call', async () => {
    setShare(undefined, undefined);
    const { user } = renderApp({ route: '/saptamana', width, account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t('weekly.picture.save') }));
    expect(await screen.findByText(t('weekly.picture.downloaded'))).toBeTruthy();
    expect(downloads).toEqual([{ name: 'saptamana-ta.png', href: 'blob:summary' }]);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe('image/png');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('canShare false for files falls back to the download', async () => {
    const share = vi.fn(async () => undefined);
    setShare(share, () => false);
    const { user } = renderApp({ route: '/saptamana', width, account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t('weekly.picture.save') }));
    expect(await screen.findByText(t('weekly.picture.downloaded'))).toBeTruthy();
    expect(share).not.toHaveBeenCalled();
    expect(downloads).toHaveLength(1);
  });

  test('closing the share sheet is not a failure and saves nothing', async () => {
    setShare(
      vi.fn(async () => {
        throw new DOMException('closed', 'AbortError');
      }),
      () => true,
    );
    const { user } = renderApp({ route: '/saptamana', width, account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t('weekly.picture.save') }));
    await waitFor(() => expect(drawn.length).toBeGreaterThan(0));
    expect(screen.queryByText(t('weekly.picture.failed'))).toBeNull();
    expect(screen.queryByText(t('weekly.picture.shared'))).toBeNull();
    expect(downloads).toHaveLength(0);
  });

  test('a browser with no 2D context shows the failure message', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    setShare(undefined, undefined);
    const { user } = renderApp({ route: '/saptamana', width, account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t('weekly.picture.save') }));
    expect(await screen.findByText(t('weekly.picture.failed'))).toBeTruthy();
    expect(downloads).toHaveLength(0);
  });

  test('the picture holds only the title, the range and the owner lines, in Romanian', async () => {
    setShare(undefined, undefined);
    const { user } = renderApp({ route: '/saptamana', width, account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t('weekly.picture.save') }));
    await screen.findByText(t('weekly.picture.downloaded'));
    expect(drawn).toEqual([
      t('weekly.title'),
      '7 dec. – 13 dec. 2026',
      'Energie înregistrată 1.850 kcal · 12 intrări',
      '3 antrenamente',
      '24 de seturi',
      '196 de repetări',
    ]);
  });
});

describe('SCR-063 failures and double presses', () => {
  test('a failed week read offers a retry that reads it again', async () => {
    reads.food.getWeekTotals.mockImplementationOnce(async () => ({ ok: false, error: { kind: 'offline' } }));
    const { user } = renderApp({ route: '/saptamana', width: 390, account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('button', { name: t('weekly.picture.save') })).toBeTruthy();
  });

  test('a second press while the share sheet is open saves nothing more', async () => {
    const share = vi.fn(() => new Promise<void>(() => undefined));
    setShare(
      share,
      vi.fn(() => true),
    );
    const { user } = renderApp({ route: '/saptamana', width: 390, account: CLIENT });
    const save = await screen.findByRole('button', { name: t('weekly.picture.save') });
    await user.click(save);
    await user.click(save);
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(downloads).toHaveLength(0);
  });
});
