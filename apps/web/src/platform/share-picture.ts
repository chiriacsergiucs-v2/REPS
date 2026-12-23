// Handing a picture drawn on this device to the person (Task 223 weekly summary, Task 473 story image): the Web Share
// API with a file where the browser allows it, else a download of the same file. Nothing is uploaded, no outside origin
// is contacted (EN-5, QG-08) and no line is logged (QG-05).

export type SharedHow = 'shared' | 'downloaded' | 'cancelled';

/** The canvas as a PNG file; `null` when the browser cannot write one. */
export async function pictureFile(canvas: HTMLCanvasElement, fileName: string): Promise<File | null> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  return blob === null ? null : new File([blob], `${fileName}.png`, { type: 'image/png' });
}

export const canShareFile = (file: File): boolean =>
  typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });

/** Opens the share sheet. `failed` = the browser refused; the caller offers the download. */
export async function shareFile(file: File, title: string): Promise<'shared' | 'cancelled' | 'failed'> {
  try {
    await navigator.share({ files: [file], title });
    return 'shared';
  } catch (error) {
    // The person closed the share sheet: nothing to save, nothing to report as a failure.
    return error instanceof DOMException && error.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
