// Task 474: the compiled coach content list is checked and refused as written, never repaired (ADR-012).
import { describe, expect, test } from 'vitest';
import { COACH_CONTENT, validateCoachContent, type CoachContentItem } from '../../../apps/web/src/app/coach-content.ts';

const item: CoachContentItem = { id: 'a', title: 'Titlu', body: 'Text', approvedOn: '2026-12-01' };

describe('validateCoachContent', () => {
  test('the shipped list is empty and valid: nothing ships without an owner-approved text', () => {
    expect(COACH_CONTENT).toEqual([]);
    expect(validateCoachContent(COACH_CONTENT)).toEqual({ ok: true, value: [] });
  });

  test('valid items are returned as written', () => {
    const items = [item, { ...item, id: 'b' }];
    expect(validateCoachContent(items)).toEqual({ ok: true, value: items });
  });

  test.each(['id', 'title', 'body'] as const)('an empty or untrimmed %s is refused with its index', (field) => {
    for (const bad of ['', ' x', 'x ', '\n']) {
      expect(validateCoachContent([item, { ...item, id: 'b', [field]: bad }])).toEqual({
        ok: false,
        error: { code: 'invalid_field', index: 1, field },
      });
    }
  });

  test.each(['', '2026-13-01', '2026-02-30', '01.12.2026'])('the approval day %j is refused', (approvedOn) => {
    expect(validateCoachContent([{ ...item, approvedOn }])).toEqual({
      ok: false,
      error: { code: 'invalid_field', index: 0, field: 'approvedOn' },
    });
  });

  test('a repeated id is refused', () => {
    expect(validateCoachContent([item, { ...item, title: 'Alt' }])).toEqual({
      ok: false,
      error: { code: 'duplicate_id', index: 1, field: 'id' },
    });
  });
});
