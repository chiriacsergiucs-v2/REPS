// Task 335 (D-729 gap row): `prepareImage` (apps/web/src/platform/image) on a real browser decoder and encoder. No
// screen is needed: the module is bundled from its source with the repository's Vite and run on a blank page. The JPEG
// is drawn by the browser; an EXIF segment with a rotation and a marker text is written into it here.
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { build, type Rolldown } from 'vite';

const MARKER = 'SECRET-GPS-47.1585N-27.6014E';
let code = '';

test.beforeAll(async () => {
  const output = (await build({
    configFile: false,
    logLevel: 'silent',
    root: resolve('apps/web'),
    build: {
      write: false,
      minify: false,
      lib: { entry: resolve('apps/web/src/platform/image/index.ts'), formats: ['iife'], name: 'RepsImage' },
    },
  })) as Rolldown.RolldownOutput[];
  code = output[0]?.output[0].code ?? '';
});

/** An APP1 Exif segment: big-endian TIFF with Orientation and ImageDescription. */
function exif(orientation: number): number[] {
  const text = [...Buffer.from(`${MARKER}\0`)];
  const u16 = (v: number) => [v >> 8, v & 255];
  const u32 = (v: number) => [...u16(v >>> 16), ...u16(v & 65535)];
  const entry = (tag: number, type: number, count: number, value: number[]) => [
    ...u16(tag),
    ...u16(type),
    ...u32(count),
    ...value,
  ];
  const textOffset = 8 + 2 + 2 * 12 + 4;
  const tiff = [
    ...Buffer.from('MM'),
    ...u16(42),
    ...u32(8),
    ...u16(2),
    ...entry(0x010e, 2, text.length, u32(textOffset)),
    ...entry(0x0112, 3, 1, [...u16(orientation), 0, 0]),
    ...u32(0),
    ...text,
  ];
  const payload = [...Buffer.from('Exif\0\0'), ...tiff];
  return [0xff, 0xe1, ...u16(payload.length + 2), ...payload];
}

/** A 80 × 40 JPEG, left half red and right half blue. */
async function photo(page: Page): Promise<number[]> {
  return page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 80;
    canvas.height = 40;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    context.fillStyle = 'red';
    context.fillRect(0, 0, 40, 40);
    context.fillStyle = 'blue';
    context.fillRect(40, 0, 40, 40);
    const blob = await new Promise<Blob>((done) => canvas.toBlob((b) => done(b as Blob), 'image/jpeg', 0.95));
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
}

type Outcome = {
  kind: string;
  type: string;
  width: number;
  height: number;
  text: string;
  pixels: number[][];
};

/** Runs `prepareImage` in the page and reads the written file back: its size, bytes and two sample pixels. */
async function prepare(
  page: Page,
  bytes: number[],
  inputType: string,
  outputType: string,
  maxOutputEdge = 2000,
): Promise<Outcome> {
  return page.evaluate(
    async (input) => {
      const api = (window as unknown as { RepsImage: typeof import('../apps/web/src/platform/image/index.ts') })
        .RepsImage;
      const result = await api.prepareImage(new Blob([new Uint8Array(input.bytes)], { type: input.inputType }), {
        inputTypes: ['image/jpeg', 'image/png', 'image/webp'],
        maxInputBytes: 5_000_000,
        maxInputPixels: 10_000_000,
        maxOutputEdge: input.maxOutputEdge,
        maxOutputBytes: 5_000_000,
        outputType: input.outputType as 'image/jpeg',
        outputQuality: 0.9,
      });
      if (!result.ok) return { kind: result.error.kind, type: '', width: 0, height: 0, text: '', pixels: [] };
      const { blob } = result.value;
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      context.drawImage(bitmap, 0, 0);
      const at = (x: number, y: number) => [...context.getImageData(x, y, 1, 1).data];
      const x = Math.floor(bitmap.width / 2);
      return {
        kind: 'ok',
        type: blob.type,
        width: result.value.width,
        height: result.value.height,
        text: new TextDecoder('latin1').decode(await blob.arrayBuffer()),
        pixels: [at(x, 2), at(x, bitmap.height - 3)],
      };
    },
    { bytes, inputType, outputType, maxOutputEdge },
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto('about:blank');
  await page.addScriptTag({ content: code });
});

for (const type of ['image/jpeg', 'image/webp']) {
  test(`335 a rotated JPEG with EXIF is written as ${type} upright, with no metadata`, async ({ page }) => {
    const plain = await photo(page);
    // Orientation 6: the camera was turned; the picture is shown rotated 90° clockwise, so red is on top.
    const tagged = [...plain.slice(0, 2), ...exif(6), ...plain.slice(2)];
    expect(Buffer.from(tagged).toString('latin1')).toContain(MARKER);

    const out = await prepare(page, tagged, 'image/jpeg', type);
    expect(out).toMatchObject({ kind: 'ok', type, width: 40, height: 80 });
    expect(out.text).not.toContain(MARKER);
    expect(out.text).not.toContain('Exif');
    const [top, bottom] = out.pixels as [number[], number[]];
    expect(top[0]).toBeGreaterThan(200);
    expect(top[2]).toBeLessThan(60);
    expect(bottom[2]).toBeGreaterThan(200);
    expect(bottom[0]).toBeLessThan(60);
  });
}

test('335 the longer side is scaled down to the bound and transparent pixels become white in a JPEG', async ({
  page,
}) => {
  const png = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 200;
    const blob = await new Promise<Blob>((done) => canvas.toBlob((b) => done(b as Blob), 'image/png'));
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
  const out = await prepare(page, png, 'image/png', 'image/jpeg', 100);
  expect(out).toMatchObject({ kind: 'ok', type: 'image/jpeg', width: 100, height: 50 });
  for (const pixel of out.pixels) expect(Math.min(...pixel.slice(0, 3))).toBeGreaterThan(245);
});

test('335 bytes that are no picture are unreadable', async ({ page }) => {
  expect((await prepare(page, [1, 2, 3, 4], 'image/jpeg', 'image/jpeg')).kind).toBe('unreadable');
});
