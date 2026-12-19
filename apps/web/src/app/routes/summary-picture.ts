// Saving the weekly summary as a picture (Task 223, PF-052, Epic 145). The picture is drawn on a canvas on the device
// from the lines the screen already shows (the owner's own data, Romanian text through `t()` in the caller), then
// offered through the Web Share API with files, or downloaded when that is not available. Nothing is uploaded, no
// outside origin is contacted (EN-5, QG-08), and no line is logged (QG-05). Colours come from the theme tokens on the
// page, so both themes and any later accent follow; the system colours are the fallback.
const WIDTH = 1080;
const PAD = 72;
const TITLE_PX = 64;
const BODY_PX = 44;
const LINE_GAP = 1.5;

export interface SummaryPictureContent {
  title: string;
  range: string;
  /** One text per row, in the order of the screen. */
  lines: readonly string[];
  /** The file name without the extension. */
  fileName: string;
}

export type SavePictureResult =
  { ok: true; how: 'shared' | 'downloaded' | 'cancelled' } | { ok: false; reason: 'unavailable' };

function token(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value === '' ? fallback : value;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const rows: string[] = [];
  let row = '';
  for (const word of text.split(' ')) {
    const next = row === '' ? word : `${row} ${word}`;
    if (row !== '' && ctx.measureText(next).width > maxWidth) {
      rows.push(row);
      row = word;
    } else {
      row = next;
    }
  }
  if (row !== '') rows.push(row);
  return rows;
}

/** Draws the picture on a new canvas; `null` when the browser gives no 2D context. */
export function drawSummaryPicture(content: SummaryPictureContent): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  const measure = canvas.getContext('2d');
  if (measure === null) return null;
  const font = token('--font-sans', 'sans-serif');
  const maxWidth = WIDTH - PAD * 2;
  measure.font = `${BODY_PX}px ${font}`;
  const rows = content.lines.flatMap((line) => wrap(measure, line, maxWidth));
  const height = Math.round(PAD * 2 + TITLE_PX * 1.4 + BODY_PX * 1.6 + (rows.length + 1) * BODY_PX * LINE_GAP);
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return null;
  ctx.fillStyle = token('--surface-100', 'Canvas');
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = token('--ink', 'CanvasText');
  ctx.textBaseline = 'top';
  let y = PAD;
  ctx.font = `800 ${TITLE_PX}px ${font}`;
  ctx.fillText(content.title, PAD, y);
  y += TITLE_PX * 1.4;
  ctx.font = `${BODY_PX}px ${font}`;
  ctx.fillStyle = token('--muted', 'GrayText');
  ctx.fillText(content.range, PAD, y);
  y += BODY_PX * 1.6;
  ctx.fillStyle = token('--ink', 'CanvasText');
  for (const row of rows) {
    y += BODY_PX * LINE_GAP;
    ctx.fillText(row, PAD, y);
  }
  return canvas;
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/** Shares the picture as a file where the browser allows it, otherwise downloads it. */
export async function saveSummaryPicture(content: SummaryPictureContent): Promise<SavePictureResult> {
  const canvas = drawSummaryPicture(content);
  if (canvas === null) return { ok: false, reason: 'unavailable' };
  const blob = await toBlob(canvas);
  if (blob === null) return { ok: false, reason: 'unavailable' };
  const file = new File([blob], `${content.fileName}.png`, { type: 'image/png' });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: content.title });
      return { ok: true, how: 'shared' };
    } catch (error) {
      // The person closed the share sheet: nothing to save, nothing to report as a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return { ok: true, how: 'cancelled' };
      // Any other share failure falls through to the download.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return { ok: true, how: 'downloaded' };
}
