// Task 721: the mobile registry's feature and route ids exist on the web (apps/web/src/app/features.ts and routes.ts).
// The mobile file is read as text: apps/mobile has its own TypeScript config (Expo) that the root runner does not load.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(join(import.meta.dirname, '../..', path), 'utf8');

const features = read('packages/shared/src/features.ts');
const routes = read('apps/web/src/app/routes.ts');
const rows = [
  ...read('apps/mobile/src/features/registry.ts').matchAll(
    /\{ id: '(RT-\d+)', feature: '(F-\d+)', path: ([^,]+), auth: '(\w+)' \}/g,
  ),
].map((m) => ({ id: m[1], feature: m[2], path: m[3], auth: m[4] }));

describe('mobile feature registry', () => {
  it('lists the identity routes', () => {
    expect(rows.map((r) => r.id)).toEqual(['RT-01', 'RT-02', 'RT-03', 'RT-33', 'RT-34', 'RT-35']);
  });
  it('registers every route under a feature the web enables and a route id the web defines under the same feature', () => {
    for (const row of rows) {
      expect(features).toContain(`'${row.feature}'`);
      expect(routes).toContain(`id: '${row.id}'`);
    }
    // The web mounts these inside the F-001 branch.
    const f001 = routes.slice(
      routes.indexOf('__FEATURE_F_001__'),
      routes.indexOf('__FEATURE_F_017__ ||', routes.indexOf('RT-37')),
    );
    for (const row of rows) {
      expect(row.feature).toBe('F-001');
      expect(f001).toContain(`id: '${row.id}'`);
    }
  });
  it('opens the privacy notice and About to everyone, as the web does', () => {
    expect(rows.filter((r) => r.auth === 'any').map((r) => r.id)).toEqual(['RT-34', 'RT-35']);
    expect(routes).toContain("id: 'RT-34', pattern: PATHS.privacy, auth: 'any'");
    expect(routes).toContain("id: 'RT-35', pattern: PATHS.about, auth: 'any'");
  });
});
