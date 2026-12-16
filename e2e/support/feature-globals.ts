// The compile-time feature constants (apps/web/src/app/feature-constants.d.ts) as globals, so specs can import route tables
// outside the bundler. Imported before any module that reads them.
import { featureDefines } from '../../apps/web/src/app/features.ts';

for (const [name, value] of Object.entries(featureDefines())) Object.assign(globalThis, { [name]: JSON.parse(value) });
