// Scanner fallback (D-729 gap row) on the production build against the local stack: in a browser without
// `BarcodeDetector` the library reader is loaded under the build's own content security policy (no `bypassCSP`), its
// `.wasm` comes from the app's origin only, and it reads a real EAN-13 drawn into the camera stream.
import { expect, test } from '@playwright/test';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);

/** The bar pattern of an EAN-13 (ISO/IEC 15420), one character per module. */
function ean13(code: string): string {
  const L = [
    '0001101',
    '0011001',
    '0010011',
    '0111101',
    '0100011',
    '0110001',
    '0101111',
    '0111011',
    '0110111',
    '0001011',
  ];
  const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const R = L.map((p) => [...p].map((bit) => (bit === '1' ? '0' : '1')).join(''));
  const G = R.map((p) => [...p].reverse().join(''));
  const digits = [...code].map(Number);
  const [first = 0] = digits;
  const left = digits.slice(1, 7).map((d, i) => (parity[first]?.[i] === 'L' ? L[d] : G[d]));
  const right = digits.slice(7).map((d) => R[d]);
  return `101${left.join('')}01010${right.join('')}101`;
}

test('the library reader loads from the app origin under the policy and reads a code', async ({ page, baseURL }) => {
  // A valid code that the catalog does not hold: reading it ends in "not found", a misread or no read does not.
  const code = '4006381333931';
  const violations: string[] = [];
  const wasm: string[] = [];
  const offOrigin: string[] = [];
  const app = new URL(baseURL ?? '').origin;
  const backend = new URL(process.env.VITE_BACKEND_URL ?? '').origin;
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith('.wasm')) wasm.push(url.origin);
    if (/^https?:$/.test(url.protocol) && url.origin !== app && url.origin !== backend) offOrigin.push(url.origin);
  });
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
  });
  await page.addInitScript((bars) => {
    Object.defineProperty(window, 'BarcodeDetector', { value: undefined, configurable: true });
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      const draw = () => {
        context.fillStyle = 'white';
        context.fillRect(0, 0, 640, 480);
        context.fillStyle = 'black';
        for (let i = 0; i < bars.length; i += 1) {
          if (bars[i] === '1') context.fillRect(130 + i * 4, 120, 4, 240);
        }
      };
      draw();
      setInterval(draw, 100);
      return canvas.captureStream(10);
    };
  }, ean13(code));

  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, freshEmail('e2e-decoder'));
  await page.goto('mancare/scaneaza?data=2026-12-07');
  const sheet = page.getByRole('dialog', { name: 'Scanarea nu a mers' });
  await expect(sheet).toContainText('Codul nu a fost găsit.', { timeout: 20_000 });
  expect(wasm.length).toBeGreaterThan(0);
  expect(new Set(wasm)).toEqual(new Set([app]));
  expect(offOrigin).toEqual([]);
  expect(violations).toEqual([]);
});
