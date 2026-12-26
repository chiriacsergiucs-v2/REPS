// Task 335 (F-135): the report's own re-encoding, with the real image service between the chosen file and the adapter.
// Only the browser's bitmap decoder and canvas encoder are stubbed, so what is checked is that the upload holds what the
// canvas wrote and nothing of the chosen file (EXIF, location included). A real browser encoder is not run here.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearPendingStore } from '@reps/backend';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { tReport } from '@reps/i18n/catalog-report';
import type { AccountId } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { ScanFallbackSheet } from '../../../apps/web/src/domains/food/ui/ScanFallbackSheet.tsx';

type Send = (...args: unknown[]) => Promise<never>;

const decode = vi.fn(async () => ({ width: 4000, height: 3000, close: () => undefined }));
const drawn: number[][] = [];
const encoded: Blob[] = [];

beforeEach(() => {
  clearPendingStore();
  decode.mockClear();
  drawn.length = 0;
  encoded.length = 0;
  vi.stubGlobal('createImageBitmap', decode);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect: () => undefined,
    drawImage: (_source: unknown, x: number, y: number, width: number, height: number) =>
      drawn.push([x, y, width, height]),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) => {
    const out = new Blob(['pixels-only'], { type: String(type) });
    encoded.push(out);
    done(out);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Task 335 report photo re-encoding', () => {
  test.each([
    ['image/jpeg', 'image/jpeg'],
    ['image/png', 'image/png'],
    ['image/webp', 'image/jpeg'],
  ])('a %s photo is uploaded as the %s the canvas wrote, without its metadata', async (type, written) => {
    const report = vi.fn<Send>(async () => ok({}) as never);
    render(
      <ScanFallbackSheet
        open
        reason="not_found"
        onEnterLabel={() => undefined}
        onCancel={() => undefined}
        accountId={'acc-1' as AccountId}
        issues={{ reportCatalogIssue: report }}
      />,
    );
    const user = userEvent.setup();
    const chosen = new File(['Exif GPSLatitude zz'], 'raft', { type });
    await user.click(screen.getByRole('button', { name: tReport('food.scan.report.action') }));
    await user.upload(screen.getByLabelText(tReport('food.scan.report.photos')), chosen);
    await user.click(screen.getByRole('button', { name: tReport('food.scan.report.send') }));
    await screen.findByText(tReport('food.scan.report.sent'));

    const [sent] = report.mock.calls[0] as unknown as [{ photos: Blob[] }];
    expect(sent.photos).toHaveLength(1);
    expect(encoded).toHaveLength(1);
    expect(sent.photos[0]).toBe(encoded[0]);
    expect(sent.photos[0]).not.toBe(chosen);
    expect(sent.photos[0]?.type).toBe(written);
    // Full size: no pixel or edge bound is decided (Question 838); the EXIF rotation is applied while decoding.
    expect(drawn).toEqual([[0, 0, 4000, 3000]]);
    expect(decode).toHaveBeenCalledWith(chosen, { imageOrientation: 'from-image' });
  });
});
