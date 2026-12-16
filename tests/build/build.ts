// Builds the production bundle into a temporary directory for the S4 checks (T-177, T-178, T-201), with optional
// feature overrides and public build settings. The real apps/web/vite.config.ts is used, so the checks see the shipped build.
import { mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { build } from 'vite';
import { featureConstant, type FeatureId } from '../../apps/web/src/app/features.ts';

export type Built = { dir: string; files: Record<string, string> };

export async function buildApp(options: { disable?: FeatureId[]; env?: Record<string, string> } = {}): Promise<Built> {
  const dir = mkdtempSync(join(tmpdir(), 'ritm-build-'));
  // Vitest runs with NODE_ENV=test; the shipped build is a production build.
  const env = { NODE_ENV: 'production', ...options.env };
  const saved = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  try {
    await build({
      root: 'apps/web',
      configFile: 'apps/web/vite.config.ts',
      mode: 'production',
      logLevel: 'silent',
      build: { outDir: dir, emptyOutDir: true },
      define: Object.fromEntries((options.disable ?? []).map((id) => [featureConstant(id), 'false'])),
    });
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) Reflect.deleteProperty(process.env, k);
      else process.env[k] = v;
    }
  }
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  const files = Object.fromEntries(
    walk(dir)
      .filter((f) => /\.(js|css|html|json|webmanifest|svg)$/.test(f))
      .map((f) => [relative(dir, f).split('\\').join('/'), readFileSync(f, 'utf8')]),
  );
  return { dir, files };
}

/** All JavaScript of a build, concatenated. */
export const scripts = (built: Built): string =>
  Object.entries(built.files)
    .filter(([name]) => name.startsWith('assets/') && name.endsWith('.js'))
    .map(([, text]) => text)
    .join('\n');

/** The asset files index.html loads at start (the entry script, its preloads and the style sheet), e.g. `assets/index-X.js`. */
export const startFiles = (built: Built): string[] =>
  [...(built.files['index.html'] ?? '').matchAll(/(?:src|href)="[^"]*\/(assets\/[^"]+)"/g)].map((m) => m[1] ?? '');

/** The JavaScript index.html loads at start, concatenated. */
export const startScripts = (built: Built): string =>
  startFiles(built)
    .filter((name) => name.endsWith('.js'))
    .map((name) => built.files[name] ?? '')
    .join('\n');
