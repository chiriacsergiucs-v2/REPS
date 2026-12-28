import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { featureDefines, switchDefines } from './src/app/features.ts';
import { readControllerIdentity } from './src/platform/controller.ts';
import { demoRoutes } from '../../scripts/demo/demo-routes.ts';

// Served from the repository's GitHub Pages path (ADR-018).
const BASE = '/REPS/';

/** The backend origin allowed by the CSP (WP-025 sets VITE_BACKEND_URL); none until then. */
function backendOrigin(): string | null {
  const raw = process.env.VITE_BACKEND_URL;
  return raw ? new URL(raw).origin : null;
}

/**
 * Content-Security-Policy as a meta tag (ADR-018: GitHub Pages sets no headers; ADR-021, TH-025): only this origin and
 * the backend origin. `'wasm-unsafe-eval'` lets the self-hosted code reader compile its `.wasm` file (owner decision
 * 2026-12-26, Question 782); it allows no JavaScript `eval`. index.html itself sets no referrer (UI-D25). Also the build sha on <html data-build> (D-428 update checks).
 */
export function cspContent(backend: string | null): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self'",
    // `data:` for the catalog illustrations read from the database (C-ST-52); no network origin.
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${backend ? ` ${backend}` : ''}`,
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ');
}

/**
 * The data controller's identity (ADR-027, WP-083): a malformed release value fails the build with the setting's name
 * (never its value); placeholders do not, because the release checklist, not the build, gates them (ADR-027 option A).
 * The fact is written to <html data-controller="placeholder|set"> so the release record can read it from the build.
 */
export function controllerState(env: NodeJS.ProcessEnv = process.env): 'placeholder' | 'set' {
  const controller = readControllerIdentity(env);
  if (!controller.ok)
    throw new Error(`${controller.error.setting} must be one line of text (ADR-027); fix the release setting`);
  return controller.value.isPlaceholder ? 'placeholder' : 'set';
}

function securityHeaders(): Plugin {
  return {
    name: 'reps-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html
          .replace(
            '<html lang="ro">',
            `<html lang="ro" data-build="${process.env.VITE_BUILD_SHA ?? 'dev'}" data-controller="${controllerState()}">`,
          )
          .replace(
            '<meta charset="UTF-8" />',
            `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${cspContent(backendOrigin())}" />`,
          ),
    },
  };
}

const ZXING_CDN = 'https://fastly.jsdelivr.net/npm/';

/**
 * `zxing-wasm` names a CDN as the default place of its `.wasm` file. The app overrides it (platform/camera), and the
 * build removes the address so no other origin is in the bundle (QG-08, T-178). The build fails if it is not found.
 */
function selfHostedZxing(): Plugin {
  let removed = false;
  return {
    name: 'reps-zxing-self-hosted',
    apply: 'build',
    transform(code, id) {
      // `barcode-detector` ships its own copy of the address beside zxing-wasm's.
      if (!/\/(zxing-wasm|barcode-detector)\//.test(id) || !code.includes(ZXING_CDN)) return null;
      removed = true;
      return { code: code.replaceAll(ZXING_CDN, ''), map: null };
    },
    buildEnd() {
      const loaded = [...this.getModuleIds()].some((id) => id.includes('/zxing-wasm/'));
      if (loaded && !removed) this.error('zxing-wasm: the default CDN address moved; update selfHostedZxing');
    },
  };
}

const listFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });

/**
 * WP-029: writes dist/sw.js from src/app/pwa/sw.js with the list of this build's shell files, and dist/404.html, a
 * copy of index.html, so a deep path such as /invitatie loads the app on the static host (RV4-006).
 */
function pwaShell(): Plugin {
  let root = process.cwd();
  let outDir = resolve(root, 'dist');
  return {
    name: 'reps-pwa-shell',
    apply: 'build',
    configResolved(config) {
      // Resolved against the app root, so the build does not depend on the directory it is started from.
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    writeBundle() {
      const index = readFileSync(join(outDir, 'index.html'), 'utf8');
      writeFileSync(join(outDir, '404.html'), index);
      const files = listFiles(outDir)
        .map((path) => relative(outDir, path).split(sep).join('/'))
        .filter((file) => !['sw.js', '404.html'].includes(file) && !file.endsWith('.map'))
        .sort();
      const hash = createHash('sha256');
      for (const file of files) hash.update(file).update(readFileSync(join(outDir, file)));
      const version = `${process.env.VITE_BUILD_SHA ?? 'dev'}-${hash.digest('hex').slice(0, 12)}`;
      const precache = files.map((file) => `${BASE}${file}`);
      const worker = readFileSync(join(root, 'src/app/pwa/sw.js'), 'utf8')
        .replace('__REPS_VERSION__', version)
        .replace('__REPS_SCOPE__', BASE)
        .replace('__REPS_SHELL__', `${BASE}index.html`)
        .replace('__REPS_PRECACHE__', JSON.stringify(precache));
      writeFileSync(join(outDir, 'sw.js'), worker);
    },
  };
}

export default defineConfig({
  base: BASE,
  define: { ...featureDefines(), ...switchDefines(process.env.VITE_LEAVE_OUT) },
  plugins: [react(), securityHeaders(), selfHostedZxing(), pwaShell(), demoRoutes()],
  css: {
    // Keep `color-scheme` as written: lowering it for older browsers writes `--lightningcss-light` and
    // `--lightningcss-dark` variables, and the name of the build tool must not appear in the bundle
    // (scripts/check-mobile.mjs --web-dist). 1048576 is lightningcss Features.LightDark.
    lightningcss: { exclude: 1048576 },
  },
});
