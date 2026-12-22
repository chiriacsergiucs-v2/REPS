// Tasks 787, 788, 817: deviceZone, pluralText, shortDate, fill and the i18n subpath exports.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fill, formatCivilDate, pluralText, shortDate } from '@reps/i18n';
import type { CivilDate, IanaZone } from '@reps/shared/time';

const day = (v: string) => v as CivilDate;

afterEach(() => vi.restoreAllMocks());

/** A fresh module (the zone is cached per app run) with the runtime naming `timeZone`. */
async function zoneRuntime(timeZone: string | undefined) {
  vi.resetModules();
  const format = vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function () {
    return { resolvedOptions: () => ({ timeZone }) } as Intl.DateTimeFormat;
  });
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const { deviceZone } = await import('@reps/shared/time');
  return { deviceZone, format, warn };
}

describe('deviceZone', () => {
  test('reads the zone once and caches it', async () => {
    const { deviceZone, format, warn } = await zoneRuntime('Europe/Bucharest');
    expect(deviceZone()).toBe('Europe/Bucharest');
    const calls = format.mock.calls.length;
    expect(deviceZone('Europe/London' as IanaZone)).toBe('Europe/Bucharest');
    expect(format.mock.calls.length).toBe(calls);
    expect(warn).not.toHaveBeenCalled();
  });

  test('no valid zone: logs once and returns the fallback of each call', async () => {
    const { deviceZone, warn } = await zoneRuntime(undefined);
    expect(deviceZone()).toBe('UTC');
    expect(deviceZone('Europe/Bucharest' as IanaZone)).toBe('Europe/Bucharest');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('device_zone_unavailable');
  });
});

describe('pluralText and shortDate', () => {
  test.each([
    [1, 'una'],
    [0, 'puține'],
    [2, 'puține'],
    [19, 'puține'],
    [101, 'puține'],
    [20, 'multe'],
    [100, 'multe'],
  ])('%i takes the form "%s"', (count, form) => {
    expect(pluralText('una | puține | multe', count)).toBe(form);
  });

  test('the year is left out only in the current year', () => {
    const today = day('2026-12-22');
    expect(shortDate(day('2026-01-01'), today)).toBe(formatCivilDate(day('2026-01-01'), 'dayMonth'));
    expect(shortDate(day('2026-01-01'), today)).not.toContain('2026');
    expect(shortDate(day('2025-12-31'), today)).toContain('2025');
  });
});

describe('fill', () => {
  test('a missing param keeps its placeholder and a given empty one is used', () => {
    expect(fill('{a} și {b}', { a: 'x' })).toBe('x și {b}');
    expect(fill('{a}!', { a: '' })).toBe('!');
    expect(fill('{a}')).toBe('{a}');
  });
});

describe('i18n subpath exports', () => {
  test('@reps/i18n/reassign resolves', async () => {
    const reassign = await import('@reps/i18n/reassign');
    expect(typeof reassign.tReassign).toBe('function');
  });

  test('the web app imports no file under packages/i18n/src', () => {
    const files = readdirSync('apps/web/src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    const deep = files.filter((f) =>
      /(from|import\()\s*['"][^'"]*i18n\/src/.test(readFileSync(join('apps/web/src', f), 'utf8')),
    );
    expect(deep).toEqual([]);
  });
});
