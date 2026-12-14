// G-004 (RV1-013): defaults in features.json cite their decision in the structured `defaultRef`, and it resolves.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { checkDefaults } from '../../scripts/check-feature-defaults.mjs';

const defined = new Set(['D-301', 'OPEN-302', 'ADR-005']);
const ok = { id: 'F-900', defaults: ['No preselected basis (D-301)'], defaultRef: ['D-301'] };

describe('G-004 feature defaults check', () => {
  test('passing fixture: cited and declared ids match and resolve; no ids needs no field', () => {
    expect(
      checkDefaults([ok, { id: 'F-901', defaults: ['Off until enabled (assumption)'] }, { id: 'F-902' }], defined),
    ).toEqual([]);
  });

  test('failing fixtures: unresolved, uncited, omitted, malformed and orphan references are each reported', () => {
    const bad = [
      { id: 'F-910', defaults: ['x (D-999)'], defaultRef: ['D-999'] },
      { id: 'F-911', defaults: ['x (D-301)'] },
      { id: 'F-912', defaults: ['x'], defaultRef: ['D-301'] },
      { id: 'F-913', defaults: ['x (D-301)'], defaultRef: ['F-001'] },
      { id: 'F-914', defaultRef: ['D-301'] },
      { id: 'F-915', defaults: ['x'], defaultRef: [] },
    ];
    const errors = checkDefaults(bad, defined).join('\n');
    expect(errors).toContain('F-910: defaultRef D-999 does not resolve');
    expect(errors).toContain('F-911: defaults cite D-301 but defaultRef omits it');
    expect(errors).toContain('F-912: defaultRef D-301 is not cited');
    expect(errors).toContain('F-913: defaultRef F-001 is not a D-');
    expect(errors).toContain('F-914: defaultRef without defaults');
    expect(errors).toContain('F-915: defaultRef must be a non-empty array');
  });

  test('the real register passes against the real definitions (run by docs:check)', () => {
    const features = JSON.parse(readFileSync('docs/flow-02/features.json', 'utf8'));
    const refs = features.filter((f) => f.defaultRef).map((f) => [f.id, ...f.defaultRef]);
    expect(refs).toEqual([
      ['F-014', 'D-301'],
      ['F-017', 'D-306'],
      ['F-069', 'D-327'],
    ]);
  });
});
