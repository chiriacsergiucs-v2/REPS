// Task 722: the web app's address is a build setting (EXPO_PUBLIC_WEB_ORIGIN), never built in; a malformed one stops the build.
import { parseWebRoot } from '@reps/shared/web-origin';
import { assertWebOriginSetting } from '../../app.config.ts';

describe('parseWebRoot', () => {
  it('reads unset and blank as no address', () => {
    expect(parseWebRoot(undefined)).toEqual({ ok: true, value: null });
    expect(parseWebRoot('   ')).toEqual({ ok: true, value: null });
  });
  it('keeps an https origin with an optional port and base path, without a trailing slash', () => {
    expect(parseWebRoot('https://example.org')).toEqual({ ok: true, value: 'https://example.org' });
    expect(parseWebRoot(' https://example.org/REPS/ ')).toEqual({ ok: true, value: 'https://example.org/REPS' });
    expect(parseWebRoot('https://example.org:8443/a/b')).toEqual({ ok: true, value: 'https://example.org:8443/a/b' });
  });
  it('refuses http, credentials, a query, a fragment, spaces and other text (typed error, no clamping)', () => {
    for (const bad of [
      'http://example.org',
      'https://user:pw@example.org',
      'https://example.org/?x=1',
      'https://example.org/#f',
      'https://exa mple.org',
      'example.org',
      'https://',
      'https://example.org/a b',
    ]) {
      expect(parseWebRoot(bad)).toEqual({ ok: false, error: { kind: 'invalid' } });
    }
  });
});

describe('assertWebOriginSetting', () => {
  it('passes when unset or valid and fails with the setting name otherwise', () => {
    expect(() => assertWebOriginSetting({})).not.toThrow();
    expect(() => assertWebOriginSetting({ EXPO_PUBLIC_WEB_ORIGIN: 'https://example.org/REPS' })).not.toThrow();
    expect(() => assertWebOriginSetting({ EXPO_PUBLIC_WEB_ORIGIN: 'http://example.org' })).toThrow(
      /EXPO_PUBLIC_WEB_ORIGIN/,
    );
  });
});

describe('webRoot', () => {
  const saved = process.env.EXPO_PUBLIC_WEB_ORIGIN;
  afterEach(() => {
    if (saved === undefined) Reflect.deleteProperty(process.env, 'EXPO_PUBLIC_WEB_ORIGIN');
    else process.env.EXPO_PUBLIC_WEB_ORIGIN = saved;
  });
  const read = () => {
    jest.resetModules();
    return jest.requireActual<typeof import('../../src/platform/web-origin.ts')>('../../src/platform/web-origin.ts')
      .webRoot;
  };
  it('is null without a setting or with a malformed one, and the root otherwise', () => {
    Reflect.deleteProperty(process.env, 'EXPO_PUBLIC_WEB_ORIGIN');
    expect(read()).toBeNull();
    process.env.EXPO_PUBLIC_WEB_ORIGIN = 'http://nope';
    expect(read()).toBeNull();
    process.env.EXPO_PUBLIC_WEB_ORIGIN = 'https://example.org/REPS/';
    expect(read()).toBe('https://example.org/REPS');
  });
});
