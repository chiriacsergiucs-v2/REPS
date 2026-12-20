// Task 253 (PF-003, F-015): the camera and code-reader service and its Romanian copy. Every failure is a typed value with a
// Romanian message and no exception (ADR-012, QG-15); `stop` releases every track and is safe to call twice (T-181 shape);
// the scan reports the first code once and stops, a decoder fault ends it with `unavailable`, and no `console` call is
// made (QG-05). The copy is still proposed (Question 783), so the test proves only that each key resolves to Romanian text.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { roCamera } from '../../packages/i18n/src/ro-camera.ts';
import { ro } from '../../packages/i18n/src/ro.ts';
import {
  nativeDecoder,
  openCamera,
  startScan,
  type CameraSource,
  type CodeDecoder,
  type ScanEvent,
} from '../../apps/web/src/platform/camera/index.ts';

const track = () => ({ stop: vi.fn() });
function streamOf(tracks: ReturnType<typeof track>[]): MediaStream {
  return { getTracks: () => tracks } as unknown as MediaStream;
}
const sourceOf = (getUserMedia: CameraSource['getUserMedia']): CameraSource => ({ getUserMedia });
const refusal = (name: string) => Object.assign(new Error('refused'), { name });

describe('Task 253 openCamera', () => {
  test.each([['NotAllowedError'], ['SecurityError']])(
    'a refused permission (%s) is denied with a Romanian message',
    async (name) => {
      const result = await openCamera(sourceOf(async () => Promise.reject(refusal(name))));
      expect(result).toEqual({ ok: false, error: { kind: 'denied', message: t('camera.denied') } });
    },
  );

  test.each([['NotFoundError'], ['NotReadableError'], ['AbortError'], ['Error']])(
    'any other failure (%s) is unavailable with a Romanian message, no exception',
    async (name) => {
      const result = await openCamera(sourceOf(async () => Promise.reject(refusal(name))));
      expect(result).toEqual({ ok: false, error: { kind: 'unavailable', message: t('camera.unavailable') } });
    },
  );

  test('a failure that is not an error object is unavailable', async () => {
    for (const cause of ['boom', null, undefined, 42]) {
      const result = await openCamera(sourceOf(async () => Promise.reject(cause)));
      expect(result).toEqual({ ok: false, error: { kind: 'unavailable', message: t('camera.unavailable') } });
    }
  });

  test('a missing mediaDevices, or one with no getUserMedia, is unsupported', async () => {
    const expected = { ok: false, error: { kind: 'unsupported', message: t('camera.unsupported') } };
    expect(await openCamera(null)).toEqual(expected);
    expect(await openCamera({} as CameraSource)).toEqual(expected);
  });

  test('with no source given the browser one is read, and a missing navigator is unsupported', async () => {
    vi.stubGlobal('navigator', undefined);
    try {
      expect(await openCamera()).toEqual({
        ok: false,
        error: { kind: 'unsupported', message: t('camera.unsupported') },
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test('the rear camera is asked for, video only', async () => {
    const getUserMedia = vi.fn(async () => streamOf([track()]));
    await openCamera(sourceOf(getUserMedia));
    expect(getUserMedia).toHaveBeenCalledWith({ video: { facingMode: { ideal: 'environment' } }, audio: false });
  });

  test('T-181 stop releases every track and is safe to call twice', async () => {
    const tracks = [track(), track()];
    const result = await openCamera(sourceOf(async () => streamOf(tracks)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(tracks[0]?.stop).not.toHaveBeenCalled();
    result.value.stop();
    result.value.stop();
    for (const tr of tracks) expect(tr.stop).toHaveBeenCalledTimes(1);
  });

  test('a caller that gave up while the prompt was open gets no camera and the tracks are released', async () => {
    const tracks = [track()];
    const controller = new AbortController();
    const result = await openCamera(
      sourceOf(async () => {
        controller.abort();
        return streamOf(tracks);
      }),
      controller.signal,
    );
    expect(result).toEqual({ ok: false, error: { kind: 'unavailable', message: t('camera.unavailable') } });
    expect(tracks[0]?.stop).toHaveBeenCalledTimes(1);
  });
});

describe('Task 253 nativeDecoder', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('without BarcodeDetector the decoder is unsupported', () => {
    vi.stubGlobal('BarcodeDetector', undefined);
    expect(nativeDecoder()).toEqual({ ok: false, error: { kind: 'unsupported', message: t('camera.unsupported') } });
  });

  test('a detector that cannot be built is unsupported, not an exception', () => {
    vi.stubGlobal('BarcodeDetector', function Throwing() {
      throw new Error('formats');
    });
    expect(nativeDecoder()).toMatchObject({ ok: false, error: { kind: 'unsupported' } });
  });

  test('with a fake detector the first code is returned with its format and the trade-item formats are asked for', async () => {
    const formats: unknown[] = [];
    vi.stubGlobal(
      'BarcodeDetector',
      class {
        constructor(options: { formats: string[] }) {
          formats.push(options.formats);
        }
        async detect() {
          return [
            { rawValue: '5901234123457', format: 'ean_13' },
            { rawValue: '00000000', format: 'ean_8' },
          ];
        }
      },
    );
    const made = nativeDecoder();
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    expect(formats).toEqual([['ean_13', 'ean_8', 'upc_a']]);
    expect(await made.value.decode({} as ImageBitmapSource)).toEqual({ value: '5901234123457', format: 'ean_13' });
  });

  test('a frame with no code gives null', async () => {
    vi.stubGlobal(
      'BarcodeDetector',
      class {
        async detect() {
          return [];
        }
      },
    );
    const made = nativeDecoder();
    expect(made.ok && (await made.value.decode({} as ImageBitmapSource))).toBeNull();
  });
});

describe('Task 253 startScan', () => {
  const video = { readyState: 4 } as unknown as ImageBitmapSource;
  const spies = ['log', 'info', 'warn', 'error', 'debug'].map((m) =>
    vi.spyOn(console, m as 'log').mockImplementation(() => undefined),
  );

  beforeEach(() => {
    vi.useFakeTimers();
    for (const spy of spies) spy.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const run = (decode: CodeDecoder['decode'], extra: { video?: ImageBitmapSource } = {}) => {
    const events: ScanEvent[] = [];
    const decoder = { decode: vi.fn(decode) };
    const scan = startScan({ video: extra.video ?? video, decoder, onEvent: (e) => events.push(e), intervalMs: 100 });
    return { events, decoder, scan };
  };

  test('the first code is reported once and the scan stops', async () => {
    let frame = 0;
    const { events, decoder } = run(async () => (++frame < 3 ? null : { value: '5901234123457', format: 'ean_13' }));
    await vi.advanceTimersByTimeAsync(1000);
    expect(events).toEqual([{ kind: 'code', code: { value: '5901234123457', format: 'ean_13' } }]);
    expect(decoder.decode).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(5000);
    expect(decoder.decode).toHaveBeenCalledTimes(3);
  });

  test('a decoder fault ends the scan with unavailable, once, and no more frames are read', async () => {
    const { events, decoder } = run(async () => Promise.reject(new Error('fault')));
    await vi.advanceTimersByTimeAsync(2000);
    expect(events).toEqual([{ kind: 'failed', error: { kind: 'unavailable', message: t('camera.unavailable') } }]);
    expect(decoder.decode).toHaveBeenCalledTimes(1);
  });

  test('stop before a code reports nothing and reads no more frames', async () => {
    const { events, decoder, scan } = run(async () => null);
    await vi.advanceTimersByTimeAsync(250);
    const reads = decoder.decode.mock.calls.length;
    scan.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(decoder.decode).toHaveBeenCalledTimes(reads);
    expect(events).toEqual([]);
  });

  test('stop while a read is in flight reports neither the code nor the fault', async () => {
    let finish: (code: { value: string; format: string } | null) => void = () => undefined;
    const pending = run(() => new Promise((resolve) => (finish = resolve)));
    pending.scan.stop();
    finish({ value: '5901234123457', format: 'ean_13' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(pending.events).toEqual([]);

    let fail: (cause: Error) => void = () => undefined;
    const faulty = run(() => new Promise((_resolve, reject) => (fail = reject)));
    faulty.scan.stop();
    fail(new Error('late'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(faulty.events).toEqual([]);
  });

  test('stop is safe to call twice', async () => {
    const { scan } = run(async () => null);
    scan.stop();
    expect(() => scan.stop()).not.toThrow();
  });

  test('a video with no frame yet is skipped, not decoded', async () => {
    const { events, decoder } = run(async () => null, { video: { readyState: 1 } as unknown as ImageBitmapSource });
    await vi.advanceTimersByTimeAsync(1000);
    expect(decoder.decode).not.toHaveBeenCalled();
    expect(events).toEqual([]);
  });

  test('QG-05 no console call happens in a code, a fault or a stopped scan', async () => {
    run(async () => ({ value: '5901234123457', format: 'ean_13' }));
    run(async () => Promise.reject(new Error('fault')));
    run(async () => null).scan.stop();
    await vi.advanceTimersByTimeAsync(2000);
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});

describe('Task 253 camera copy', () => {
  test('T-216 every camera.* key resolves through t() to non-empty Romanian text', () => {
    const keys = Object.keys(roCamera) as (keyof typeof roCamera)[];
    expect(keys.sort()).toEqual(['camera.denied', 'camera.unavailable', 'camera.unsupported']);
    for (const key of keys) {
      const text = t(key);
      expect(text).toBe(roCamera[key]);
      expect(text.length).toBeGreaterThan(20);
      expect(text).not.toBe(key);
      // Romanian copy: it carries the diacritics of the language, not an English sentence.
      expect(text).toMatch(/[ăâîșț]/);
    }
  });

  test('every camera.* key is part of the merged Romanian table', () => {
    for (const key of Object.keys(roCamera) as (keyof typeof roCamera)[]) expect(ro[key]).toBe(roCamera[key]);
  });

  test('each failure kind names a way forward: the manual label route or the browser settings', () => {
    expect(t('camera.denied')).toMatch(/setările browserului/);
    for (const key of ['camera.denied', 'camera.unavailable', 'camera.unsupported'] as const) {
      expect(t(key)).toMatch(/etichetă|produsul/);
    }
  });
});
