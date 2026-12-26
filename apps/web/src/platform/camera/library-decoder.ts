// The library code reader (Task 253, Question 782) for a browser without `BarcodeDetector`: `barcode-detector` over
// `zxing-wasm`, loaded on demand by `loadDecoder` so it is not in the start chunk. The `.wasm` file is a file of this
// build, served from the app's own origin: the library's default CDN address is overridden here and removed from the
// bundle by vite.config.ts (QG-08, ADR-021).
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : `${prefix}${path}`),
  },
});

export { BarcodeDetector };
