// T-260 (D-479, QG-08; PT-536): the app is ad-free. No advertising origin is allowed by the content security policy,
// none appears in the build, and no advertising SDK is a dependency. Together with T-176 (one network door) and T-178
// (only the app and backend origins) this refuses an ad request at the source, in the policy and in the build.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { checkNetwork } from '../architecture/rules.ts';
import { readWorkspaceTree } from '../architecture/source.ts';
import { buildApp, type Built } from './build.ts';

const BACKEND = 'https://abcdefghijklmnop.supabase.co';

/** Hosts and package names of common advertising networks and SDKs; adding an ad origin needs an owner decision. */
const AD_ORIGINS =
  /(?:doubleclick\.net|googlesyndication\.com|googleadservices\.com|adservice\.google\.|pagead2|amazon-adsystem\.com|adnxs\.com|criteo\.(?:com|net)|taboola\.com|outbrain\.com|adsrvr\.org|rubiconproject\.com|pubmatic\.com|facebook\.net|connect\.facebook\.com|unity3d\.com\/ads)/i;
const AD_PACKAGES = /(?:adsense|admob|react-ads|google-publisher-tag|react-adsense|adsbygoogle|ima-sdk|prebid)/i;

function adReferences(built: Built): string[] {
  const found: string[] = [];
  for (const [name, text] of Object.entries(built.files)) if (AD_ORIGINS.test(text)) found.push(name);
  return found;
}

describe('T-260 no advertising', () => {
  test('T-260 the content security policy names no advertising origin: only this origin and the backend', async () => {
    const built = await buildApp({ env: { VITE_BACKEND_URL: BACKEND } });
    const content = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(
      built.files['index.html'] ?? '',
    )?.[1];
    expect(content).toBeTruthy();
    const sources = (content ?? '')
      .split(';')
      .flatMap((d) => d.trim().split(/\s+/).slice(1))
      .filter((s) => !["'self'", "'none'", "'wasm-unsafe-eval'", 'data:'].includes(s));
    expect(sources).toEqual([BACKEND]);
    expect(AD_ORIGINS.test(content ?? '')).toBe(false);
  });

  test('T-260 the build references no advertising origin or SDK', async () => {
    const built = await buildApp({ env: { VITE_BACKEND_URL: BACKEND } });
    expect(adReferences(built)).toEqual([]);
  });

  test('T-260 negative self-test: an advertising origin in a build file is reported', () => {
    const fake: Built = {
      dir: '',
      files: { 'assets/x.js': 'fetch("https://pagead2.googlesyndication.com/pagead.js")' },
    };
    expect(adReferences(fake)).toEqual(['assets/x.js']);
  });

  test('T-260 no advertising SDK is a dependency', () => {
    // Every workspace manifest: the root and the app (ADR-032).
    const names = ['package.json', 'apps/web/package.json'].flatMap((file) => {
      const manifest = JSON.parse(readFileSync(file, 'utf8')) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      return [...Object.keys(manifest.dependencies ?? {}), ...Object.keys(manifest.devDependencies ?? {})];
    });
    expect(names.filter((n) => AD_PACKAGES.test(n))).toEqual([]);
  });

  test('T-260 a request to an advertising origin from outside the one network door is found', () => {
    const tree = { 'apps/web/src/app/ads.ts': "await fetch('https://pagead2.googlesyndication.com/x');" };
    expect(checkNetwork(tree)).toHaveLength(1);
    expect(checkNetwork(readWorkspaceTree())).toEqual([]);
  });
});
