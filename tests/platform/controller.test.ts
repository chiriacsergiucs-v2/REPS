// T-294 (ADR-027, D-491, QG-15; WP-083): the data controller's identity read from release configuration. Unset or blank
// settings give the placeholders and `isPlaceholder`; configured values are kept exactly (surrounding spaces aside);
// a value with a line break or another control character is a typed error naming the setting, never trimmed into shape.
import { describe, expect, test } from 'vitest';
import { CONTROLLER_PLACEHOLDER, readControllerIdentity } from '../../apps/web/src/platform/controller.ts';

const RELEASE = {
  VITE_CONTROLLER_NAME: 'Exemplu Sport SRL',
  VITE_CONTROLLER_CUI: 'RO99999999',
  VITE_CONTROLLER_REG_COM: 'J40/0000/2027',
  VITE_CONTROLLER_CONTACT: 'date@exemplu.test',
} as const;

describe('T-294 controller identity from release configuration', () => {
  test('T-294 with nothing set, every field is a placeholder: REPS, 12344567, Reg. Com. and contact pending', () => {
    expect(readControllerIdentity({})).toEqual({
      ok: true,
      value: {
        name: 'REPS',
        cui: '12344567',
        regCom: null,
        contact: null,
        placeholders: ['name', 'cui', 'regCom', 'contact'],
        isPlaceholder: true,
      },
    });
  });

  test('T-294 blank settings count as unset', () => {
    const got = readControllerIdentity({ VITE_CONTROLLER_NAME: '   ', VITE_CONTROLLER_CUI: '' });
    expect(got.ok && got.value.placeholders).toEqual(['name', 'cui', 'regCom', 'contact']);
  });

  test('T-294 all four values set: no placeholder, values kept exactly', () => {
    expect(readControllerIdentity({ ...RELEASE, VITE_CONTROLLER_NAME: '  Exemplu Sport SRL ' })).toEqual({
      ok: true,
      value: {
        name: 'Exemplu Sport SRL',
        cui: 'RO99999999',
        regCom: 'J40/0000/2027',
        contact: 'date@exemplu.test',
        placeholders: [],
        isPlaceholder: false,
      },
    });
  });

  test('T-294 a value equal to its placeholder is still a placeholder (the release checklist row is not met)', () => {
    const got = readControllerIdentity({
      ...RELEASE,
      VITE_CONTROLLER_NAME: CONTROLLER_PLACEHOLDER.name,
      VITE_CONTROLLER_CUI: CONTROLLER_PLACEHOLDER.cui,
      VITE_CONTROLLER_REG_COM: 'În curs de înregistrare',
    });
    expect(got.ok && got.value.placeholders).toEqual(['name', 'cui', 'regCom']);
    expect(got.ok && got.value.isPlaceholder).toBe(true);
    expect(got.ok && got.value.regCom).toBeNull();
  });

  test('T-294 one missing field keeps isPlaceholder true', () => {
    const got = readControllerIdentity({ ...RELEASE, VITE_CONTROLLER_CONTACT: undefined });
    expect(got.ok && got.value.placeholders).toEqual(['contact']);
    expect(got.ok && got.value.isPlaceholder).toBe(true);
  });

  test.each([
    ['VITE_CONTROLLER_NAME', 'name', 'Exemplu\nSport SRL'],
    ['VITE_CONTROLLER_CUI', 'cui', 'RO9999\t9999'],
    ['VITE_CONTROLLER_REG_COM', 'regCom', 'J40/0000/2027\u0000'],
    ['VITE_CONTROLLER_CONTACT', 'contact', 'date@exemplu.test\r\nBcc: x'],
  ] as const)(
    'T-294 QG-15 %s with a control character is a typed error, not a cleaned value',
    (setting, field, raw) => {
      expect(readControllerIdentity({ ...RELEASE, [setting]: raw })).toEqual({
        ok: false,
        error: { kind: 'invalid', field, setting },
      });
    },
  );
});
