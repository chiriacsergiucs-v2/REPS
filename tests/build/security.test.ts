// T-177 (QG-12, TH-039): no secret pattern in src/ or the build output.
// T-178 (TH-025, TH-022, TH-001): the built CSP allows only the app and the backend origins, and the build references
// no third-party origin.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { scan, selfTest } from '../../scripts/scan-secrets.mjs';
import { buildApp, type Built } from './build.ts';

const BACKEND = 'https://abcdefghijklmnop.supabase.co';

function csp(html: string): Record<string, string[]> {
  const content = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1];
  expect(content, 'CSP meta tag').toBeTruthy();
  return Object.fromEntries(
    (content ?? '')
      .split(';')
      .map((d) => d.trim().split(/\s+/))
      .map(([name = '', ...sources]) => [name, sources]),
  );
}

/**
 * URL-like strings that are not requests: XML namespace names, React's error-page text, the backend SDK's
 * documentation links inside its warning texts, and the auth SDK's default URL constant (`http://localhost:9999`),
 * which is never used because the client is always built with the backend URL (WP-025). The CSP's connect-src is the
 * enforcement for real requests (T-178 above). The licence deeds and the MoveKit page are link targets of required
 * credits: the app opens them only when the person follows the link and never requests them.
 */
const NOT_REQUESTS = [
  /^http:\/\/www\.w3\.org\//,
  /^https:\/\/react\.dev\/errors\//,
  /^https:\/\/github\.com\/(?:supabase\/supabase-js\/|orgs\/supabase\/discussions\/)/,
  /^http:\/\/localhost:9999$/,
  /^https:\/\/creativecommons\.org\/(?:licenses\/by\/|publicdomain\/zero\/)/,
  /^https:\/\/movekit\.com$/,
];

function thirdPartyOrigins(built: Built, allowed: string[]): string[] {
  const found = new Set<string>();
  for (const [name, text] of Object.entries(built.files)) {
    for (const [url] of text.matchAll(/\b(?:https?|wss?):\/\/[^\s"'`)<>\\;,]+/g)) {
      if (NOT_REQUESTS.some((re) => re.test(url))) continue;
      const origin = new URL(url).origin;
      if (!allowed.includes(origin)) found.add(`${name}: ${origin}`);
    }
  }
  return [...found];
}

describe('T-177 secret scan', () => {
  test('T-177 the scanner catches every synthetic secret and passes public settings', () => {
    expect(selfTest()).toEqual({ missed: [], falsePositives: [] });
  });

  test('T-177 no secret pattern in src/ or in the build output', async () => {
    const built = await buildApp({ env: { VITE_BACKEND_URL: BACKEND } });
    expect(scan(['apps/web/src', 'packages', built.dir])).toEqual([]);
  });
});

describe('T-178 CSP and origins', () => {
  test('T-178 without a backend the CSP allows only this origin, in index.html and the 404 fallback', async () => {
    const built = await buildApp();
    for (const page of ['index.html', '404.html']) {
      const policy = csp(built.files[page] ?? '');
      for (const [directive, sources] of Object.entries(policy)) {
        const extra = { 'script-src': ["'wasm-unsafe-eval'"], 'img-src': ['data:'] }[directive] ?? [];
        const own = ["'self'", ...extra];
        expect(sources, directive).toEqual(directive === 'object-src' ? ["'none'"] : own);
      }
      expect(Object.keys(policy)).toEqual(expect.arrayContaining(['default-src', 'script-src', 'connect-src']));
      expect(built.files[page]).toContain('<meta name="referrer" content="no-referrer" />');
    }
    expect(thirdPartyOrigins(built, [])).toEqual([]);
  });

  test('T-178 with the backend set, connect-src adds exactly the backend origin and nothing else changes', async () => {
    const built = await buildApp({ env: { VITE_BACKEND_URL: `${BACKEND}/rest/v1` } });
    const policy = csp(built.files['index.html'] ?? '');
    expect(policy['connect-src']).toEqual(["'self'", BACKEND]);
    for (const [directive, sources] of Object.entries(policy)) {
      if (directive !== 'connect-src')
        expect(
          sources.every(
            (s) => ["'self'", "'none'", "'wasm-unsafe-eval'"].includes(s) || (directive === 'img-src' && s === 'data:'),
          ),
          directive,
        ).toBe(true);
    }
    expect(thirdPartyOrigins(built, [BACKEND])).toEqual([]);
  });

  test('T-178 negative self-test: a third-party origin in a build file is reported', () => {
    const fake: Built = { dir: '', files: { 'assets/x.js': 'fetch("https://cdn.example.com/a.js")' } };
    expect(thirdPartyOrigins(fake, [])).toEqual(['assets/x.js: https://cdn.example.com']);
  });

  test('T-178 the source page loads nothing from another origin', () => {
    expect(
      thirdPartyOrigins({ dir: '', files: { 'index.html': readFileSync('apps/web/index.html', 'utf8') } }, []),
    ).toEqual([]);
  });
});
