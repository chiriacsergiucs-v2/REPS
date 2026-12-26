// Tasks 345 and 413: prepareImage and prepareMealPhoto, with a fake bitmap decoder and canvas. Only the pixels drawn on
// the canvas reach the output, so no metadata of the chosen file is carried.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { prepareImage, type ImageLimits } from '../../apps/web/src/platform/image/index.ts';
import { prepareMealPhoto } from '../../apps/web/src/platform/image/meal-photo.ts';

const limits: ImageLimits = {
  inputTypes: ['image/jpeg'],
  maxInputBytes: 100,
  maxInputPixels: 8_000_000,
  maxOutputEdge: 1000,
  maxOutputBytes: 50,
  outputType: 'image/jpeg',
  outputQuality: 0.8,
};
const file = (size = 10, type = 'image/jpeg') => new Blob(['x'.repeat(size)], { type });
const decode = vi.fn();
const close = vi.fn();
let written: Blob | null;

beforeEach(() => {
  written = new Blob(['clean'], { type: 'image/jpeg' });
  decode.mockReset().mockResolvedValue({ width: 2000, height: 1000, close });
  vi.stubGlobal('createImageBitmap', decode);
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({ fillRect: () => {}, drawImage: () => {} }),
      toBlob: (done: (blob: Blob | null) => void) => done(written),
    }),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('Task 345 prepareImage', () => {
  test('writes a new scaled file and applies the EXIF rotation while decoding', async () => {
    const chosen = file();
    const done = await prepareImage(chosen, limits);
    expect(done.ok && [done.value.width, done.value.height]).toEqual([1000, 500]);
    expect(done.ok && done.value.blob).toBe(written);
    expect(done.ok && done.value.blob).not.toBe(chosen);
    expect(decode).toHaveBeenCalledWith(chosen, { imageOrientation: 'from-image' });
    expect(close).toHaveBeenCalled();
  });

  test.each([
    ['unsupported_type', () => prepareImage(file(10, 'text/plain'), limits)],
    ['input_too_large', () => prepareImage(file(101), limits)],
    ['input_too_large', () => prepareImage(file(), { ...limits, maxInputPixels: 10 })],
    ['unreadable', () => (decode.mockRejectedValue(new Error('bad')), prepareImage(file(), limits))],
    ['encode_failed', () => ((written = null), prepareImage(file(), limits))],
    ['encode_failed', () => ((written = new Blob(['p'], { type: 'image/png' })), prepareImage(file(), limits))],
    ['output_too_large', () => prepareImage(file(), { ...limits, maxOutputBytes: 1 })],
  ])('typed error %s', async (kind, run) => {
    expect(await run()).toEqual({ ok: false, error: { kind } });
  });
});

describe('Task 413 prepareMealPhoto', () => {
  test('a non-image is refused; an image comes back re-encoded, with no network call', async () => {
    const fetched = vi.fn();
    vi.stubGlobal('fetch', fetched);
    expect(await prepareMealPhoto(file(10, 'text/plain'), limits)).toEqual({
      ok: false,
      error: { kind: 'unsupported_type' },
    });
    expect(await prepareMealPhoto(file(), limits)).toEqual({ ok: true, value: written });
    expect(fetched).not.toHaveBeenCalled();
  });
});
