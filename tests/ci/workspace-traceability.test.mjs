import { describe, expect, it } from 'vitest';
import { analyze, load } from '../../scripts/check-workspace-traceability.mjs';

describe('WS-00 traceability validator (documentation only)', () => {
  const clean = load();
  const copy = () => structuredClone(clean);

  it('accepts the current proposed registers', () => {
    expect(analyze(clean)).toEqual([]);
  });

  it('rejects duplicate or missing decision identifiers', () => {
    const data = copy();
    data.spec = data.spec.replace('| D-WS-65 |', '| D-WS-64 |');
    expect(analyze(data).join(' ')).toContain('decision');
  });

  it('rejects unknown dependencies', () => {
    const data = copy();
    data.manifest.packages[1].dependsOn = ['WS-99'];
    expect(analyze(data).join(' ')).toContain('unknown dependency');
  });

  it('rejects cycles and self-dependencies', () => {
    const data = copy();
    data.manifest.packages[0].dependsOn = ['WS-01'];
    data.manifest.packages[2].dependsOn = ['WS-02'];
    expect(analyze(data).join(' ')).toContain('cycle');
  });

  it('rejects a missing acceptance row', () => {
    const data = copy();
    data.acceptance = data.acceptance.replace(/^\| WS-AC-00\s+\|.*\n/m, '');
    expect(analyze(data).join(' ')).toContain('acceptance');
  });

  it('rejects a mismatched reciprocal test reference', () => {
    const data = copy();
    data.tests = data.tests.replace('WS-AC-00 ', 'WS-AC-01 ');
    expect(analyze(data).join(' ')).toContain('reciprocal');
  });

  it('rejects an unsupported completion claim', () => {
    const data = copy();
    data.backlog = data.backlog.replace('Partially done', 'Done');
    expect(analyze(data).join(' ')).toContain('Done');
  });

  it('rejects a changed package objective', () => {
    const data = copy();
    data.manifest.packages[0].objective = 'Changed objective';
    expect(analyze(data).join(' ')).toContain('specification');
  });

  it('rejects product identifiers in the workspace manifest', () => {
    const data = copy();
    data.manifest.packages[0].id = 'WP-001';
    expect(analyze(data).join(' ')).toContain('package');
  });

  it('rejects malformed schemas and duplicate assignments', () => {
    const data = copy();
    data.manifest.packages[0].acceptance.push(data.manifest.packages[0].acceptance[0]);
    data.manifest.packages[1].size = 'XL';
    expect(analyze(data).join(' ')).toContain('duplicate');
    expect(analyze(data).join(' ')).toContain('size');
  });
});
