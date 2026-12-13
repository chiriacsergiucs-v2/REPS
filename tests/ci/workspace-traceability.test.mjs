import { describe, expect, it } from 'vitest';
import { analyze, load } from '../../scripts/check-workspace-traceability.mjs';

describe('WS-00 traceability validator (documentation only)', () => {
  const clean = load();
  const copy = () => structuredClone(clean);

  it('accepts the current owner-approved registers', () => {
    expect(analyze(clean)).toEqual([]);
  });

  it('rejects missing, duplicate, or historical delivery ownership', () => {
    const data = copy();
    data.delivery.packages[0].originals[0] = 'WS-00';
    data.delivery.packages[1].originals.push('WS-03');
    const errors = analyze(data);
    expect(errors).toContain('invalid or duplicate delivery ownership WS-00');
    expect(errors).toContain('invalid or duplicate delivery ownership WS-03');
    expect(errors).toContain('missing delivery ownership WS-02');
  });

  it('rejects dropped delivery prerequisites and dependency cycles', () => {
    const data = copy();
    data.delivery.packages[0].dependsOn = ['DP-03'];
    expect(analyze(data)).toEqual(
      expect.arrayContaining(['delivery dependency projection DP-01', 'delivery dependency cycle DP-01']),
    );
  });

  it('rejects delivery completion while the original requirements remain open', () => {
    const data = copy();
    data.backlog = data.backlog.replace(
      /^\| WS-02 \|([^|]+)\|[^|]+\|.*$/m,
      '| WS-02 |$1| In progress | Owner boundary checks are pending. |',
    );
    data.deliveryBacklog = data.deliveryBacklog.replace(
      /^\| DP-01 \|([^|]+)\|[^|]+\|.*$/m,
      '| DP-01 |$1| Done | PR #123 — Implementation tested. |',
    );
    expect(analyze(data)).toContain('delivery Done before original WS-02');
  });

  it('rejects delivery completion before a delivery dependency', () => {
    const data = copy();
    data.deliveryBacklog = data.deliveryBacklog.replace(
      /^\| DP-04 \|([^|]+)\|[^|]+\|.*$/m,
      '| DP-04 |$1| Done | PR #123 — Implementation tested. |',
    );
    expect(analyze(data)).toContain('delivery Done before dependency DP-04 → DP-03');
  });

  it('rejects delivery completion without implementation PR evidence', () => {
    const data = copy();
    data.deliveryBacklog = data.deliveryBacklog.replace(
      /^\| DP-02 \|([^|]+)\|[^|]+\|.*$/m,
      '| DP-02 |$1| Done | Tested |',
    );
    expect(analyze(data)).toContain('missing delivery Done evidence DP-02');
  });

  it('rejects a delivery ledger that omits a package or uses an unknown status', () => {
    const missing = copy();
    missing.deliveryBacklog = missing.deliveryBacklog.replace(/^\| DP-08 \|.*\n/m, '');
    expect(analyze(missing)).toContain('delivery ledger coverage');
    const unknown = copy();
    unknown.deliveryBacklog = unknown.deliveryBacklog.replace(
      /^\| DP-04 \|([^|]+)\|[^|]+\|(.*)$/m,
      '| DP-04 |$1| Finished |$2',
    );
    expect(analyze(unknown)).toContain('invalid delivery ledger entry DP-04');
  });

  it('rejects fewer than five delivery packages', () => {
    const data = copy();
    data.delivery.packages = data.delivery.packages.slice(0, 4);
    expect(analyze(data)).toContain('expected 5–10 delivery packages');
  });

  it('rejects a historical package that is no longer Done', () => {
    const data = copy();
    data.backlog = data.backlog.replace(/^\| WS-06 \|([^|]+)\|[^|]+\|(.*)$/m, '| WS-06 |$1| Blocked |$2');
    expect(analyze(data)).toContain('historical completion missing WS-06');
  });

  it('rejects an inactive delivery manifest', () => {
    const data = copy();
    data.delivery.status = 'proposed';
    expect(analyze(data)).toContain('invalid active delivery manifest or ledger');
  });

  it('rejects a delivery package marked Not started while its original work has begun', () => {
    const data = copy();
    data.deliveryBacklog = data.deliveryBacklog.replace(
      /^\| DP-01 \|([^|]+)\|[^|]+\|.*$/m,
      '| DP-01 |$1| Not started | Prerequisites complete |',
    );
    expect(analyze(data)).toContain('delivery status behind original DP-01 → WS-02');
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
    data.backlog = data.backlog.replace(
      /^\| WS-00 \|([^|]+)\|[^|]+\|.*$/m,
      '| WS-00 |$1| Done | No completion evidence |',
    );
    expect(analyze(data)).toContain('WS-00: Done without implementation PR and evidence or historical sha and CI run');
  });

  it('accepts evidence recorded in the implementation PR before its final CI run exists', () => {
    const data = copy();
    data.backlog = data.backlog.replace(
      /^\| WS-07 \|([^|]+)\|[^|]+\|.*$/m,
      '| WS-07 |$1| Done | PR #123 — WS-T-07 passed locally. |',
    );
    expect(analyze(data)).toEqual([]);
  });

  it('accepts a bare sha and CI run only for the historical packages', () => {
    const data = copy();
    data.backlog = data.backlog.replace(
      /^\| WS-07 \|([^|]+)\|[^|]+\|.*$/m,
      '| WS-07 |$1| Done | ' + 'a'.repeat(40) + ' run 1 |',
    );
    expect(analyze(data)).toEqual(['WS-07: Done without implementation PR and evidence or historical sha and CI run']);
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
  it('rejects a rewritten decision with unchanged identity and count', () => {
    const data = copy();
    data.spec = data.spec.replace(
      'One active implementation run globally across providers initially',
      'Unlimited concurrent implementation runs',
    );
    expect(analyze(data).join(' ')).toContain('baseline digest');
  });

  it('rejects coordinated weakening of an acceptance and its reciprocal test', () => {
    const data = copy();
    const before = 'C4 assessment records affected boundaries and risks';
    data.acceptance = data.acceptance.replace(before, 'No assessment required');
    data.tests = data.tests.replace(before, 'No assessment required');
    expect(analyze(data).join(' ')).toContain('baseline digest');
  });

  it('rejects coordinated renaming of a mapped acceptance and test', () => {
    const data = copy();
    const p = data.manifest.packages[0];
    p.acceptance = p.acceptance.map((id) => (id === 'WS-AC-00-01' ? 'WS-AC-00-99' : id));
    p.tests = p.tests.map((id) => (id === 'WS-T-00-01' ? 'WS-T-00-99' : id));
    data.acceptance = data.acceptance.replaceAll('WS-AC-00-01', 'WS-AC-00-99').replaceAll('WS-T-00-01', 'WS-T-00-99');
    data.tests = data.tests.replaceAll('WS-AC-00-01', 'WS-AC-00-99').replaceAll('WS-T-00-01', 'WS-T-00-99');
    expect(analyze(data).join(' ')).toContain('baseline digest');
  });

  it('rejects a manifest status regression', () => {
    const data = copy();
    data.manifest.status = 'proposed';
    data.backlog = data.backlog.replace(
      /^\| WS-00\s+\|.*$/m,
      '| WS-00 | Architecture approval and impact assessment | Done | ' + '0'.repeat(40) + ' run 123 |',
    );
    expect(analyze(data).join(' ')).toContain('manifest status');
  });

  it('rejects a false source revision', () => {
    const data = copy();
    data.manifest.baseRevision = '0'.repeat(40);
    expect(analyze(data).join(' ')).toContain('baseline digest');
  });

  it('reports malformed records without throwing', () => {
    const data = copy();
    data.manifest.packages[0].id = {};
    data.manifest.packages[1].acceptance = [null];
    expect(analyze(data).join(' ')).toContain('invalid');
    expect(analyze(null).join(' ')).toContain('invalid');
    expect(analyze({ ...copy(), tests: null }).join(' ')).toContain('invalid');
  });

  it('rejects a detached table row instead of counting it as visible traceability', () => {
    const data = copy();
    data.acceptance = data.acceptance.replace(/^\| WS-AC-00-01\s+\|.*$/m, (row) => '\n' + row);
    expect(analyze(data).join(' ')).toContain('contiguous');
  });
});
