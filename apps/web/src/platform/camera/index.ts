// Camera and code reader (Task 253, PF-003; F-015 Barcode scan and catalog match): a technical service with no business
// rule. It opens the rear camera with `getUserMedia` (allowed by ADR-002), hands frames to a decoder through a small port,
// and answers every failure as a typed value with a Romanian message through `t()` (ADR-012, QG-15), never as an
// exception. Nothing leaves the device: no network call, no log line, no frame or code value stored (QG-05, QG-08, EN-5).
// The decoder is a port: `loadDecoder` uses the browser's own `BarcodeDetector` where there is one, else the library
// reader of `library-decoder.ts`, loaded on demand (Question 782).
import { t } from '@reps/i18n';
import { err, ok, type Result } from '@reps/shared/result';

/** Why the camera or the reader is not usable. `denied`: permission refused; `unavailable`: no camera, busy or failed;
 * `unsupported`: this browser has no camera API or no code reader. */
export type CameraErrorKind = 'denied' | 'unavailable' | 'unsupported';
export type CameraError = { kind: CameraErrorKind; message: string };

const MESSAGES = {
  denied: 'camera.denied',
  unavailable: 'camera.unavailable',
  unsupported: 'camera.unsupported',
} as const satisfies Record<CameraErrorKind, string>;

const cameraError = (kind: CameraErrorKind): CameraError => ({ kind, message: t(MESSAGES[kind]) });

/** An open camera: attach `stream` to a video element; `stop` releases the camera and is safe to call twice. */
export type Camera = { stream: MediaStream; stop: () => void };

/** The part of `navigator.mediaDevices` used here, so a test or another platform can hand in its own. */
export type CameraSource = Pick<MediaDevices, 'getUserMedia'>;

function browserSource(): CameraSource | null {
  try {
    return globalThis.navigator?.mediaDevices ?? null;
  } catch {
    return null;
  }
}

function kindOfFailure(cause: unknown): CameraErrorKind {
  const name =
    typeof cause === 'object' && cause !== null && 'name' in cause ? String((cause as { name: unknown }).name) : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  return 'unavailable';
}

/** Opens the rear camera; an `AbortSignal` already aborted when the camera arrives stops it and answers `unavailable`. A missing API is `unsupported`, a refused permission is `denied`, anything else is `unavailable`. */
export async function openCamera(
  source: CameraSource | null = browserSource(),
  signal?: AbortSignal,
): Promise<Result<Camera, CameraError>> {
  if (!source || typeof source.getUserMedia !== 'function') return err(cameraError('unsupported'));
  try {
    const stream = await source.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    let stopped = false;
    const stop = (): void => {
      if (stopped) return;
      stopped = true;
      for (const track of stream.getTracks()) track.stop();
    };
    // A caller that gave up while the permission prompt was open gets no camera and the light goes off.
    if (signal?.aborted) {
      stop();
      return err(cameraError('unavailable'));
    }
    return ok({ stream, stop });
  } catch (cause) {
    return err(cameraError(kindOfFailure(cause)));
  }
}

/** One code read from a frame. The value is a product code and is journal-adjacent data: never log it (QG-05). */
export type DecodedCode = { value: string; format: string };

/** Turns one frame into a code, or `null` when the frame holds none (the usual case). A decoder rejects only on a fault. */
export type CodeDecoder = { decode: (frame: ImageBitmapSource) => Promise<DecodedCode | null> };

/** The trade-item formats of the code model (`@reps/domain-food` GTIN-8, UPC-A, EAN-13); GTIN-14 is not read. */
export const DEFAULT_FORMATS = ['ean_13', 'ean_8', 'upc_a'] as const;

// The shape of the browser's BarcodeDetector (not in the TypeScript DOM lib).
type NativeDetector = { detect: (frame: ImageBitmapSource) => Promise<{ rawValue: string; format: string }[]> };
type NativeDetectorConstructor = new (options?: { formats?: readonly string[] }) => NativeDetector;

function decoderOf(
  Detector: NativeDetectorConstructor,
  formats: readonly string[],
): Result<CodeDecoder, CameraError> {
  let detector: NativeDetector;
  try {
    detector = new Detector({ formats });
  } catch {
    return err(cameraError('unsupported'));
  }
  return ok({
    decode: async (frame) => {
      const found = await detector.detect(frame);
      const first = found[0];
      return first ? { value: first.rawValue, format: first.format } : null;
    },
  });
}

/** The browser's own reader, or `unsupported` where the browser has none. No dependency, no wasm, no outside origin. */
export function nativeDecoder(formats: readonly string[] = DEFAULT_FORMATS): Result<CodeDecoder, CameraError> {
  const Detector = (globalThis as { BarcodeDetector?: NativeDetectorConstructor }).BarcodeDetector;
  if (typeof Detector !== 'function') return err(cameraError('unsupported'));
  return decoderOf(Detector, formats);
}

/**
 * The browser's own reader, else the library one. `unsupported` without WebAssembly; `unavailable` when the library
 * cannot be loaded.
 */
export async function loadDecoder(
  formats: readonly string[] = DEFAULT_FORMATS,
): Promise<Result<CodeDecoder, CameraError>> {
  const native = nativeDecoder(formats);
  if (native.ok || typeof WebAssembly !== 'object') return native;
  try {
    const { BarcodeDetector } = await import('./library-decoder.ts');
    return decoderOf(BarcodeDetector as unknown as NativeDetectorConstructor, formats);
  } catch {
    return err(cameraError('unavailable'));
  }
}

/** What a running scan reports: the first code it reads, or the one fault that stopped it. */
export type ScanEvent = { kind: 'code'; code: DecodedCode } | { kind: 'failed'; error: CameraError };

export type ScanOptions = {
  /** A video element (or any frame source) showing the camera. */
  video: ImageBitmapSource;
  decoder: CodeDecoder;
  onEvent: (event: ScanEvent) => void;
  /** Milliseconds between reads; default 250. */
  intervalMs?: number;
};

/** Reads frames until the first code or a decoder fault, reports it once, then stops itself. `stop` ends it early. */
export function startScan(options: ScanOptions): { stop: () => void } {
  const interval = options.intervalMs ?? 250;
  let running = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tick = async (): Promise<void> => {
    if (!running) return;
    let code: DecodedCode | null = null;
    try {
      // A video with no frame yet is skipped; a decoder would reject on it.
      const ready = (options.video as { readyState?: number }).readyState;
      if (ready === undefined || ready >= 2) code = await options.decoder.decode(options.video);
    } catch {
      if (!running) return;
      running = false;
      options.onEvent({ kind: 'failed', error: cameraError('unavailable') });
      return;
    }
    if (!running) return;
    if (code) {
      running = false;
      options.onEvent({ kind: 'code', code });
      return;
    }
    timer = setTimeout(() => void tick(), interval);
  };
  void tick();
  return {
    stop: () => {
      running = false;
      if (timer !== undefined) clearTimeout(timer);
    },
  };
}
