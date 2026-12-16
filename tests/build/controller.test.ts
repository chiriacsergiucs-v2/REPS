// T-295 (ADR-027, ADR-015, QG-15; WP-083): the release settings reach the shipped build. A build with the four
// VITE_CONTROLLER_* values carries them and marks <html data-controller="set">; without them it is marked
// "placeholder", which the Gate F checklist row reads (no deploy guard: ADR-027 option A); a malformed value stops the
// build and the message names the setting, never the value.
import { describe, expect, test } from 'vitest';
import { controllerState } from '../../apps/web/vite.config.ts';
import { buildApp, scripts } from './build.ts';

const RELEASE = {
  VITE_CONTROLLER_NAME: 'Exemplu Sport SRL',
  VITE_CONTROLLER_CUI: 'RO99999999',
  VITE_CONTROLLER_REG_COM: 'J40/0000/2027',
  VITE_CONTROLLER_CONTACT: 'date@exemplu.test',
};

describe('T-295 the firm identity in the build', () => {
  test('T-295 without release values the build is marked placeholder', () => {
    expect(controllerState({})).toBe('placeholder');
    expect(controllerState({ ...RELEASE, VITE_CONTROLLER_CONTACT: '' })).toBe('placeholder');
  });

  test('T-295 a malformed value stops the build naming the setting, not the value', () => {
    const run = () => controllerState({ ...RELEASE, VITE_CONTROLLER_CUI: 'RO99\n99999' });
    expect(run).toThrow(/VITE_CONTROLLER_CUI/);
    expect(run).not.toThrow(/RO99/);
  });

  test('T-295 a build with the four release values carries them and is marked set', async () => {
    const built = await buildApp({ env: RELEASE });
    expect(built.files['index.html']).toMatch(/<html lang="ro" data-build="[^"]*" data-controller="set">/);
    const js = scripts(built);
    for (const value of Object.values(RELEASE)) expect(js).toContain(value);
  });
});
