// On-device image preparation (Task 345, reused by Task 413): a technical service with no business rule. It checks a
// chosen file, scales it down and writes it again through a canvas. Only the pixels reach the new file, so EXIF, location
// included, is left behind. No upload, no network call (EN-5, QG-08), no log line (QG-05), and every failure is a typed
// value (ADR-012, QG-15); the caller owns the message.
//
// The size, type and quality bounds are not set here: the owner has not approved their values (Task 345 AC 4), so every
// caller hands them in.
import { err, ok, type Result } from '@reps/shared/result';

export type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';

export type ImageLimits = {
  /** Input types accepted. */
  inputTypes: readonly ImageType[];
  /** A larger input file is refused. */
  maxInputBytes: number;
  /** An input with more pixels (width times height) is refused. */
  maxInputPixels: number;
  /** The longer side of the output; a smaller picture is not enlarged. */
  maxOutputEdge: number;
  /** A larger output file is refused. */
  maxOutputBytes: number;
  outputType: ImageType;
  /** 0 to 1, for the lossy output types. */
  outputQuality: number;
};

/** `unsupported_type`: the file is not of an accepted type; `input_too_large`: too many bytes or pixels; `unreadable`:
 * the browser cannot decode it; `encode_failed`: the browser cannot write the output type; `output_too_large`: the
 * written file is over its bound. */
export type ImageError = {
  kind: 'unsupported_type' | 'input_too_large' | 'unreadable' | 'encode_failed' | 'output_too_large';
};

export type PreparedImage = { blob: Blob; width: number; height: number };

function draw(bitmap: ImageBitmap, width: number, height: number, type: ImageType): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  // JPEG has no transparency: without a fill, transparent pixels come out black.
  if (type === 'image/jpeg') {
    context.fillStyle = 'white';
    context.fillRect(0, 0, width, height);
  }
  context.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

export async function prepareImage(file: Blob, limits: ImageLimits): Promise<Result<PreparedImage, ImageError>> {
  if (!(limits.inputTypes as readonly string[]).includes(file.type)) return err({ kind: 'unsupported_type' });
  if (file.size > limits.maxInputBytes) return err({ kind: 'input_too_large' });

  let bitmap: ImageBitmap;
  try {
    // The camera's rotation is in the metadata that is dropped, so it is applied to the pixels here.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return err({ kind: 'unreadable' });
  }

  try {
    if (bitmap.width * bitmap.height > limits.maxInputPixels) return err({ kind: 'input_too_large' });
    const scale = Math.min(1, limits.maxOutputEdge / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = draw(bitmap, width, height, limits.outputType);
    if (!canvas) return err({ kind: 'encode_failed' });
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, limits.outputType, limits.outputQuality),
    );
    // A browser that cannot write the asked type answers with a PNG instead of failing.
    if (!blob || blob.type !== limits.outputType) return err({ kind: 'encode_failed' });
    if (blob.size > limits.maxOutputBytes) return err({ kind: 'output_too_large' });
    return ok({ blob, width, height });
  } catch {
    return err({ kind: 'encode_failed' });
  } finally {
    bitmap.close();
  }
}
