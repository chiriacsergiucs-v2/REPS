// The trainer profile rules (Task 498): typed errors with message keys, nothing cut, limits equal to the SQL checks.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { roDiscovery } from '@reps/i18n/discovery';
import { checkProfile, EMPTY_PROFILE_TEXT, PROFILE_FIELDS, PROFILE_MAX, sameProfileText } from '@reps/domain-discovery';

const text = (over: Partial<typeof EMPTY_PROFILE_TEXT>) => ({ ...EMPTY_PROFILE_TEXT, ...over });

describe('checkProfile', () => {
  test('a draft may be empty; surrounding white space is left out', () => {
    expect(checkProfile(EMPTY_PROFILE_TEXT, false)).toEqual({ ok: true, value: EMPTY_PROFILE_TEXT });
    expect(checkProfile(text({ description: '  Despre\nmine \n' }), true)).toEqual({
      ok: true,
      value: text({ description: 'Despre\nmine' }),
    });
  });

  test('publishing needs a description, not a name', () => {
    expect(checkProfile(text({ name: 'Alex', description: ' \n' }), true)).toEqual({
      ok: false,
      error: [
        {
          kind: 'invalid',
          field: 'description',
          code: 'required',
          messageKey: 'discovery.profile.descriptionRequired',
        },
      ],
    });
  });

  test.each(PROFILE_FIELDS)('%s is accepted at its limit and refused above it, draft or not', (field) => {
    const max = PROFILE_MAX[field];
    // A character outside the basic plane is one character for the database.
    const full = text({ description: 'd', [field]: '💪'.repeat(max) });
    expect(checkProfile(full, true)).toEqual({ ok: true, value: full });
    const problem = { kind: 'invalid', field, code: 'too_long', messageKey: 'discovery.profile.tooLong' };
    const over = text({ description: 'd', [field]: 'a'.repeat(max + 1) });
    expect(checkProfile(over, false)).toEqual({ ok: false, error: [problem] });
  });

  test('every broken field is named', () => {
    const over = 'a'.repeat(2001);
    const checked = checkProfile(text({ services: over, conditions: over }), true);
    expect(checked.ok ? [] : checked.error.map((p) => `${p.field}/${p.code}`)).toEqual([
      'description/required',
      'services/too_long',
      'conditions/too_long',
    ]);
    for (const problem of checked.ok ? [] : checked.error) expect(roDiscovery).toHaveProperty([problem.messageKey]);
  });

  test('the limits are the ones of the migration', () => {
    const sql = readFileSync('supabase/migrations/20261231430000_discovery_trainer_profiles.sql', 'utf8');
    for (const field of PROFILE_FIELDS) {
      expect(sql).toContain(`check (char_length(${field}) <= ${PROFILE_MAX[field]})`);
      expect(sql).toContain(`char_length(v_${field}) > ${PROFILE_MAX[field]}`);
    }
  });
});

test('sameProfileText ignores surrounding white space only', () => {
  expect(sameProfileText(text({ name: ' Alex ' }), text({ name: 'Alex' }))).toBe(true);
  expect(sameProfileText(text({ name: 'Alex' }), text({ name: 'alex' }))).toBe(false);
});
