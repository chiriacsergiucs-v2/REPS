// The lossless check of the planning store (planning/README.md, owner decision 2026-12-15) passes on the committed
// store and catches each injected defect: a lost or doubled old id, a changed quoted source, a broken reference, a
// fifth milestone, a changed frozen file and a lost goal-run step.
import { describe, expect, it } from 'vitest';
import { checkPlanning, loadStore } from '../../scripts/planning/check-planning.mjs';

const root = '.';
const base = loadStore(root);
const fresh = () => structuredClone(base);
const errorsOf = (mutate) => {
  const store = fresh();
  mutate(store);
  return checkPlanning(root, store).errors;
};

describe('plan:check', () => {
  it('passes on the committed store', () => {
    const { errors, summary } = checkPlanning(root, fresh());
    expect(errors).toEqual([]);
    expect(summary).toMatch(/^plan:check ok: /);
  });

  it('catches an old id that no record keeps', () => {
    const errors = errorsOf((s) => {
      const t = s.tasks.find((x) => x.was.includes('WP-044'));
      t.was = t.was.filter((id) => id !== 'WP-044');
    });
    expect(errors).toContain('WP-044 (defined in the sources) is kept by no record');
  });

  it('catches an old id kept by two records', () => {
    const errors = errorsOf((s) => s.tasks[1].was.push(s.tasks[0].was[0]));
    expect(errors.some((e) => e.includes('is kept by both'))).toBe(true);
  });

  it('catches a quoted source that is no longer verbatim', () => {
    const errors = errorsOf((s) => {
      const src = s.tasks.find((x) => x.sources.some((y) => y.text)).sources.find((y) => y.text);
      src.text += ' (paraphrased)';
    });
    expect(errors.some((e) => e.includes('quoted text no longer in'))).toBe(true);
  });

  it('catches a broken reference and a wrong milestone', () => {
    const errors = errorsOf((s) => {
      s.tasks[0].epic = 99999;
      s.tasks[1].milestone = 'v3';
      s.tasks[2].needs.questions.push(99999);
    });
    expect(errors.some((e) => e.includes('epic 99999 does not exist'))).toBe(true);
    expect(errors.some((e) => e.includes('milestone "v3"'))).toBe(true);
    expect(errors.some((e) => e.includes('needs question 99999'))).toBe(true);
  });

  it('fails on a needs.tasks cycle of two or three tasks and names it (Task 811)', () => {
    const chain = (length) =>
      errorsOf((s) => {
        const ring = s.tasks.slice(0, length);
        ring.forEach((t, i) => (t.needs.tasks = [ring[(i + 1) % length].number]));
      }).filter((e) => e.startsWith('needs.tasks cycle: '));
    const [a, b, c] = base.tasks.map((t) => `Task ${t.number}`);
    expect(chain(2)).toEqual([`needs.tasks cycle: ${a} → ${b} → ${a}`]);
    expect(chain(3)).toEqual([`needs.tasks cycle: ${a} → ${b} → ${c} → ${a}`]);
  });

  it('does not call a shared dependency a cycle (Task 811)', () => {
    const errors = errorsOf((s) => {
      const [a, b, c, d] = s.tasks;
      a.needs.tasks = [b.number, c.number];
      b.needs.tasks = [d.number];
      c.needs.tasks = [d.number];
      d.needs.tasks = [];
    });
    expect(errors.filter((e) => e.includes('cycle'))).toEqual([]);
  });

  it('allows exactly four milestones', () => {
    const errors = errorsOf((s) => s.milestones.push({ ...s.milestones[0], id: 'v3', was: [] }));
    expect(errors.some((e) => e.includes('milestones must be exactly'))).toBe(true);
  });

  it('catches a frozen file that changed', () => {
    const errors = errorsOf((s) => {
      s.frozen.files['docs/backlog.md'] = '0'.repeat(64);
    });
    expect(errors.some((e) => e.startsWith('docs/backlog.md changed after it was frozen'))).toBe(true);
  });

  it('keeps the history of a retired goal without its state file (owner deleted the goal files 2026-12-18)', () => {
    const errors = errorsOf((s) => {
      const t = s.tasks.find((x) => x.history.some((h) => h.goal));
      t.history = t.history.filter((h) => !h.goal);
    });
    expect(errors.some((e) => /^goal .* step .* is in 0 history entries/.test(e))).toBe(false);
  });
});
