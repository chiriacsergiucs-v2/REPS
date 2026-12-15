// `pnpm legal:check` (planning/README.md › Commands, owner decision 2026-12-15): the probes report open legal items,
// the placeholder controller identity, a missing consent gate (ADR-028) and an unreachable privacy notice (LEG-04);
// each finding gets one open fix task in the Legal compliance epic; a rerun creates nothing new; findings never make
// the command fail. Fixture stores and fixture files only, never the real store.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fileText } from '../../scripts/planning/apply.mjs';
import { FILES, findingKey, legalCheck, runProbes } from '../../scripts/planning/legal-check.mjs';

const DATE = '2026-12-20';
const legal = (number: number, status: string, was: string) => ({
  number,
  title: `Legal title ${number}`,
  status,
  was: [was],
  sources: [],
});
const store = () => ({
  milestones: [],
  epics: [
    { number: 1, title: 'Other', summary: '', feature: null, questions: [], history: [], was: [], sources: [] },
    {
      number: 2,
      title: 'Legal compliance',
      summary: '',
      feature: null,
      questions: [],
      history: [],
      was: [],
      sources: [],
    },
  ],
  tasks: [] as Array<Record<string, unknown>>,
  questions: [],
  legal: [
    legal(1, 'recorded', 'LEG-01'),
    legal(2, 'open', 'LEG-02'),
    legal(3, 'needs review', 'LEG-03'),
    legal(4, 'fixed', 'LEG-04'),
  ],
});

/** A repository in which every probe passes. */
const compliant = (): Record<string, string> => ({
  [FILES.controller]: "export const CONTROLLER_PLACEHOLDER = {\n  name: 'Placeholder',\n  cui: '0000',\n} as const;",
  '.env.production':
    'VITE_CONTROLLER_NAME=Firm\nVITE_CONTROLLER_CUI=123\nVITE_CONTROLLER_REG_COM=J1\nVITE_CONTROLLER_CONTACT=addr',
  [FILES.consentGate]: 'export const CONSENT_PATH = 1;\nexport function HealthConsentProvider() {}',
  [FILES.app]: "<HealthConsentProvider>\n{ to: href(PATHS.privacy), labelKey: 'legal.privacyLink' },",
  [`${FILES.migrations}/1_a.sql`]:
    "create function private.op_begin(p uuid) returns jsonb as $$ begin\n if not private.has_health_consent(x) then return 'consent_required'; end if; end $$;",
  [FILES.routes]: "{ id: 'RT-34', pattern: PATHS.privacy, auth: 'any' },",
  [FILES.signIn]: "t('legal.privacyLink')",
  [FILES.privacyNotice]: 'export function PrivacyNotice() {}',
  [FILES.accessRunbook]: '# runbook',
});
const without = (files: Record<string, string>, key: string) =>
  Object.fromEntries(Object.entries(files).filter(([k]) => k !== key));
const reader = (files: Record<string, string>) => (rel: string) => files[rel] ?? null;
const lister = (files: Record<string, string>) => (rel: string) =>
  Object.keys(files)
    .filter((f) => f.startsWith(`${rel}/`))
    .map((f) => f.slice(rel.length + 1));
const probe = (files: Record<string, string>, s = store()) => runProbes(s, reader(files), lister(files));
const probes = (files: Record<string, string>) => probe(files).map((f: { probe: string }) => f.probe);

describe('legal:check probes', () => {
  it('reports only open and needs-review legal items on a compliant repository', () => {
    const found = probe(compliant());
    expect(found.map((f: { legal: number }) => f.legal)).toEqual([2, 3]);
    expect(found.every((f: { probe: string }) => f.probe === 'legal-status')).toBe(true);
  });

  it('reports the placeholder controller identity when the repository sets no real values', () => {
    const files = compliant();
    delete files['.env.production'];
    const [f] = probe(files).filter((x: { probe: string }) => x.probe === 'controller-placeholder');
    expect(f).toMatchObject({ legal: 1, file: FILES.controller });
    expect(f.detail).toContain('"Placeholder"');
    expect(findingKey(f)).toBe('controller-placeholder:1');
  });

  it('reports a placeholder value set in the environment file as a placeholder', () => {
    const files = {
      ...compliant(),
      '.env.production':
        'VITE_CONTROLLER_NAME=Placeholder\nVITE_CONTROLLER_CUI=1\nVITE_CONTROLLER_REG_COM=J\nVITE_CONTROLLER_CONTACT=a',
    };
    expect(probes(files)).toContain('controller-placeholder');
  });

  it('reports an unfinished marker in the legal text', () => {
    const files = { ...compliant(), [FILES.privacyNotice]: 'line\n// TODO name the firm' };
    const [f] = probe(files).filter((x: { probe: string }) => x.probe === 'legal-text-marker');
    expect(f).toMatchObject({ file: FILES.privacyNotice, detail: 'TODO/FIXME/TBD/XXX marker on line(s) 2' });
  });

  it('reports a missing client consent gate and an unmounted one', () => {
    const files = without(compliant(), FILES.consentGate);
    files[FILES.app] = "{ to: href(PATHS.privacy), labelKey: 'legal.privacyLink' },";
    const found = probe(files).filter((x: { probe: string }) => x.probe === 'consent-gate-client');
    expect(found.map((f: { key: string; legal: number }) => [f.key, f.legal])).toEqual([
      ['provider', 3],
      ['shell', 3],
    ]);
  });

  it('reports a newer migration that replaces op_begin without the consent gate', () => {
    const files = {
      ...compliant(),
      [`${FILES.migrations}/2_b.sql`]: 'create or replace function private.op_begin(p uuid) as $$ begin null; end $$;',
    };
    const [f] = probe(files).filter((x: { probe: string }) => x.probe === 'consent-gate-server');
    expect(f).toMatchObject({ legal: 3, file: `${FILES.migrations}/2_b.sql` });
  });

  it('reports a privacy notice that is not reachable before account creation', () => {
    const files = { ...compliant(), [FILES.signIn]: '' };
    expect(probes(files)).toContain('privacy-notice-reachable');
  });

  it('reports a missing access-request runbook', () => {
    const files = without(compliant(), FILES.accessRunbook);
    expect(probes(files)).toContain('access-request-runbook');
  });
});

describe('legal:check tasks', () => {
  const files = () => {
    const f = compliant();
    delete f['.env.production'];
    return f;
  };

  it('creates one task per finding in the Legal compliance epic, milestone pilot', () => {
    const r = legalCheck(store(), reader(files()), lister(files()), DATE);
    expect(r.created).toEqual([1, 2, 3]);
    expect(r.store.tasks[2]).toEqual({
      number: 3,
      title: 'Privacy notice shows the placeholder controller identity',
      epic: 2,
      milestone: 'pilot',
      status: 'todo',
      needs: { questions: [], tasks: [], legal: [1], acceptance: [], tests: [] },
      evidence: '—',
      history: [{ date: DATE, note: 'Created by the legal check' }],
      was: [],
      sources: [],
      alsoEpics: [],
      finding: 'controller-placeholder:1',
    });
    expect(r.findings.map((f: { task: number }) => f.task)).toEqual([1, 2, 3]);
    expect(Object.keys(r.findings[0])).toEqual(['probe', 'legal', 'title', 'detail', 'file', 'task']);
  });

  it('is idempotent: a rerun reuses the open tasks', () => {
    const first = legalCheck(store(), reader(files()), lister(files()), DATE);
    const second = legalCheck(first.store, reader(files()), lister(files()), '2026-12-21');
    expect(second.created).toEqual([]);
    expect(second.store).toEqual(first.store);
    expect(second.findings).toEqual(first.findings);
  });

  it('creates a new task when the earlier one for the finding is done', () => {
    const first = legalCheck(store(), reader(files()), lister(files()), DATE);
    first.store.tasks[0].status = 'done';
    const second = legalCheck(first.store, reader(files()), lister(files()), DATE);
    expect(second.created).toEqual([4]);
  });

  it('exits 0 with findings and writes legal-findings.json; a rerun adds no task', () => {
    const root = mkdtempSync(join(tmpdir(), 'legal-check-'));
    mkdirSync(join(root, 'planning'));
    const s = store();
    for (const kind of ['milestones', 'epics', 'tasks', 'questions', 'legal'] as const)
      writeFileSync(join(root, 'planning', `${kind}.json`), fileText(kind, s[kind]));
    for (const [rel, text] of Object.entries(files())) {
      mkdirSync(dirname(join(root, rel)), { recursive: true });
      writeFileSync(join(root, rel), text);
    }
    const run = () =>
      execFileSync('node', ['scripts/planning/legal-check.mjs', '--root', root, '--date', DATE], { encoding: 'utf8' });
    expect(run()).toContain('3 finding(s)');
    const tasks = readFileSync(join(root, 'planning', 'tasks.json'), 'utf8');
    expect(run()).toContain('0 task(s) created');
    expect(readFileSync(join(root, 'planning', 'tasks.json'), 'utf8')).toBe(tasks);
    const out = JSON.parse(readFileSync(join(root, 'planning', 'legal-findings.json'), 'utf8'));
    expect(out.ranOn).toBe(DATE);
    expect(out.findings).toHaveLength(3);
  });
});
