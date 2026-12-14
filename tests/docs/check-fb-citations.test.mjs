// G-005: the Furniture Builder citation check finds uncited mentions, accepts each citation form, reads a table row or
// list item on its own, and holds the line against the baseline.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { compare, scan, selfTest, uncited } from '../../scripts/check-fb-citations.mjs';

describe('G-005 Furniture Builder citations', () => {
  test('the negative self-test passes', () => {
    expect(selfTest()).toEqual([]);
  });

  test('a mention needs a citation form in its own row, item or paragraph', () => {
    expect(uncited('docs/x.md', 'Furniture Builder works this way.')).toHaveLength(1);
    expect(uncited('docs/x.md', 'Furniture Builder works this way (FB ADR-126).')).toHaveLength(0);
    expect(uncited('docs/x.md', '| Furniture Builder | none |\n| other | FB ADR-126 |')).toHaveLength(1);
    expect(uncited('docs/x.md', '- Furniture Builder does it\n  and says so in `docs/adr/A.md`')).toHaveLength(0);
  });

  test('the real stage documents have no uncited mention beyond the baseline, and the baseline has no stale entry', () => {
    const baseline = JSON.parse(readFileSync('docs/flow-09/fb-citations-baseline.json', 'utf8')).keys;
    const { mentions, uncited: found } = scan();
    expect(mentions).toBeGreaterThan(50);
    const { added, stale } = compare(found, baseline);
    expect({ added: added.map((f) => `${f.file}:${f.line}`), stale }).toEqual({ added: [], stale: [] });
  });

  test('a new uncited mention is reported and a fixed one leaves a stale entry', () => {
    const found = uncited('docs/x.md', 'Furniture Builder does this.');
    expect(compare(found, []).added).toHaveLength(1);
    expect(
      compare(
        [],
        found.map((f) => f.key),
      ).stale,
    ).toHaveLength(1);
  });
});
