#!/usr/bin/env node
// The on-demand legal check (`planning/README.md` › Commands, owner decision 2026-12-15). It runs read-only probes over
// the planning store and the repository files, writes `planning/legal-findings.json` and adds one fix task in the
// "Legal compliance" epic for each finding that has no open task yet. It never blocks: findings are reported, not
// failed on; only a crash or an unreadable store exits non-zero. Every probe states the repository file it is grounded
// on; no legal fact is decided here (operating-model §7.2 item 4). Output names records and files only, never personal
// data (QG-05).
//
//   pnpm legal:check [--root <dir>] [--date YYYY-MM-DD]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isMain } from '../lib/is-main.mjs';
import { fileText, loadStore, parseArgs } from './apply.mjs';

export const LEGAL_EPIC = 'Legal compliance';
const REVIEW_STATUS = ['open', 'needs review'];
const CLOSED_TASK = ['done', 'dropped'];

/** A reader of repository files relative to `root`; null when the file does not exist. */
export function fileReader(root) {
  return (rel) => {
    const path = `${root}/${rel}`;
    return existsSync(path) ? readFileSync(path, 'utf8') : null;
  };
}

/** The repository files the probes read, by role. */
export const FILES = {
  controller: 'packages/shared/src/controller.ts',
  legalTexts: [
    'apps/web/src/app/legal/PrivacyNotice.tsx',
    'apps/web/src/app/legal/About.tsx',
    'apps/web/src/app/legal/ControllerDetails.tsx',
    'packages/i18n/src/ro-legal.ts',
  ],
  envFiles: ['.env', '.env.production', '.env.production.local'],
  consentGate: 'apps/web/src/app/HealthConsent.tsx',
  app: 'apps/web/src/app/App.tsx',
  account: 'apps/web/src/app/screens-account.tsx',
  migrations: 'supabase/migrations',
  routes: 'apps/web/src/app/routes.ts',
  signIn: 'apps/web/src/domains/identity/ui/SignInScreen.tsx',
  privacyNotice: 'apps/web/src/app/legal/PrivacyNotice.tsx',
  accessRunbook: 'docs/runbooks/access-request-export.md',
};

/** Reads one `KEY=value` setting from dotenv text (quotes stripped); null when unset or blank. */
function envValue(text, key) {
  const m = text.match(new RegExp(`^\\s*${key}\\s*=\\s*(.*)$`, 'm'));
  const v = m
    ? m[1]
        .trim()
        .replace(/^(['"])(.*)\1$/, '$2')
        .trim()
    : '';
  return v === '' ? null : v;
}

/** The body of the newest migration's definition of `private.op_begin`, with its file; null when none defines it. */
export function latestOpBegin(read, list) {
  const files = list(FILES.migrations)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  let found = null;
  for (const f of files) {
    const text = read(`${FILES.migrations}/${f}`) ?? '';
    const m = text.match(/function\s+private\.op_begin\s*\([\s\S]*?\$\$[\s\S]*?\$\$\s*;/);
    if (m) found = { file: `${FILES.migrations}/${f}`, body: m[0] };
  }
  return found;
}

/**
 * The probes. Each returns findings `{probe, ref, title, detail, file?}`; `ref` is the old id of the legal item the
 * finding concerns (resolved to its number through `was`), or for a record-level probe the legal number itself.
 */
export const PROBES = [
  {
    // (a) The store itself: a legal item still open or awaiting review.
    probe: 'legal-status',
    run: ({ store }) =>
      store.legal
        .filter((l) => REVIEW_STATUS.includes(l.status))
        .map((l) => ({
          probe: 'legal-status',
          legal: l.number,
          title: `Review Legal ${l.number}: ${l.title}`,
          detail: `Legal ${l.number} is "${l.status}": it needs review`,
          file: 'planning/legal.json',
        })),
  },
  {
    // (b) LEG-01 / ADR-027 / D-491: the shipped notice and About screen show the controller placeholders until the
    // release sets the VITE_CONTROLLER_* values (OA-17). The repository can only show whether it holds real values.
    probe: 'controller-placeholder',
    run: ({ read }) => {
      const text = read(FILES.controller);
      const at = { probe: 'controller-placeholder', ref: 'LEG-01', file: FILES.controller };
      if (text === null)
        return [
          { ...at, title: 'Controller identity source is missing', detail: `${FILES.controller} does not exist` },
        ];
      const block = text.match(/CONTROLLER_PLACEHOLDER\s*=\s*\{([\s\S]*?)\}/)?.[1] ?? '';
      const name = block.match(/name:\s*'([^']*)'/)?.[1];
      const cui = block.match(/cui:\s*'([^']*)'/)?.[1];
      if (name === undefined || cui === undefined)
        return [
          {
            ...at,
            title: 'Controller placeholders cannot be read',
            detail: `CONTROLLER_PLACEHOLDER name and cui not found in ${FILES.controller}; the probe needs updating`,
          },
        ];
      const real = (key, placeholder) =>
        FILES.envFiles.some((f) => {
          const v = envValue(read(f) ?? '', key);
          return v !== null && v !== placeholder;
        });
      const missing = [
        ...(real('VITE_CONTROLLER_NAME', name) ? [] : ['VITE_CONTROLLER_NAME']),
        ...(real('VITE_CONTROLLER_CUI', cui) ? [] : ['VITE_CONTROLLER_CUI']),
        ...(real('VITE_CONTROLLER_REG_COM', null) ? [] : ['VITE_CONTROLLER_REG_COM']),
        ...(real('VITE_CONTROLLER_CONTACT', null) ? [] : ['VITE_CONTROLLER_CONTACT']),
      ];
      if (!missing.length) return [];
      return [
        {
          ...at,
          title: 'Privacy notice shows the placeholder controller identity',
          detail:
            `The privacy notice (SCR-058) and About (SCR-059) fall back to the placeholder name "${name}" and CUI ` +
            `"${cui}" (ADR-027, D-491); the repository sets no real ${missing.join(', ')}. The values are release ` +
            'variables (OA-17); confirm them on the Gate F checklist before a production release',
        },
      ];
    },
  },
  {
    // (b) Unfinished markers in the shipped legal text and its components.
    probe: 'legal-text-marker',
    run: ({ read }) =>
      FILES.legalTexts.flatMap((f) => {
        const text = read(f);
        if (text === null) return [];
        const lines = text
          .split('\n')
          .map((line, i) => (/\b(TODO|FIXME|TBD|XXX)\b/.test(line) ? i + 1 : 0))
          .filter(Boolean);
        return lines.length
          ? [
              {
                probe: 'legal-text-marker',
                ref: 'LEG-04',
                key: f,
                title: `Unfinished marker in the legal text: ${f}`,
                detail: `TODO/FIXME/TBD/XXX marker on line(s) ${lines.join(', ')}`,
                file: f,
              },
            ]
          : [];
      }),
  },
  {
    // (c) ADR-028 client side: the consent gate in front of the journal routes exists and the shell mounts it.
    probe: 'consent-gate-client',
    run: ({ read }) => {
      const gate = read(FILES.consentGate);
      const app = read(FILES.app);
      const out = [];
      const at = { probe: 'consent-gate-client', ref: 'LEG-03' };
      if (gate === null || !/export function HealthConsentProvider\b/.test(gate) || !/CONSENT_PATH/.test(gate))
        out.push({
          ...at,
          key: 'provider',
          title: 'Health consent gate is missing from the app',
          detail: `${FILES.consentGate} no longer exports HealthConsentProvider with the consent route (ADR-028, D-494)`,
          file: FILES.consentGate,
        });
      if (app === null || !/<HealthConsentProvider>/.test(app))
        out.push({
          ...at,
          key: 'shell',
          title: 'App shell does not mount the health consent gate',
          detail: `${FILES.app} does not render <HealthConsentProvider> (ADR-028, AC-F001-05)`,
          file: FILES.app,
        });
      return out;
    },
  },
  {
    // (c) ADR-028 server side: the newest definition of private.op_begin still refuses with consent_required.
    probe: 'consent-gate-server',
    run: ({ read, list }) => {
      const op = latestOpBegin(read, list);
      if (op && /consent_required/.test(op.body) && /has_health_consent/.test(op.body)) return [];
      return [
        {
          probe: 'consent-gate-server',
          ref: 'LEG-03',
          title: 'Database consent gate is missing from private.op_begin',
          detail: op
            ? `The newest private.op_begin (${op.file}) no longer checks has_health_consent and answers consent_required (ADR-028)`
            : `No migration under ${FILES.migrations} defines private.op_begin (ADR-028)`,
          file: op?.file ?? FILES.migrations,
        },
      ];
    },
  },
  {
    // (d) LEG-04 engineering consequence (legal-and-privacy.md): "A Romanian notice reachable before account creation
    // and from the account screen".
    probe: 'privacy-notice-reachable',
    run: ({ read }) => {
      const out = [];
      const at = { probe: 'privacy-notice-reachable', ref: 'LEG-04' };
      const routes = read(FILES.routes) ?? '';
      if (read(FILES.privacyNotice) === null || !/pattern:\s*PATHS\.privacy,\s*auth:\s*'any'/.test(routes))
        out.push({
          ...at,
          key: 'route',
          title: 'Privacy notice route is missing or not open signed out',
          detail: `${FILES.privacyNotice} or its route (PATHS.privacy, auth 'any', in ${FILES.routes}) is missing`,
          file: FILES.routes,
        });
      if (!/legal\.privacyLink/.test(read(FILES.signIn) ?? ''))
        out.push({
          ...at,
          key: 'sign-in',
          title: 'Privacy notice is not linked before account creation',
          detail: `${FILES.signIn} no longer links the privacy notice (legal.privacyLink)`,
          file: FILES.signIn,
        });
      if (!/href\(PATHS\.privacy\)[^}]*legal\.privacyLink/.test(read(FILES.account) ?? ''))
        out.push({
          ...at,
          key: 'account',
          title: 'Privacy notice is not linked from the account screen',
          detail: `${FILES.account} no longer lists the privacy notice among the account links`,
          file: FILES.account,
        });
      return out;
    },
  },
  {
    // (d) LEG-11 engineering consequence (legal-and-privacy.md): a full copy is an operator procedure
    // (`docs/runbooks/access-request-export.md`) while food export is not a feature.
    probe: 'access-request-runbook',
    run: ({ read }) =>
      read(FILES.accessRunbook) === null
        ? [
            {
              probe: 'access-request-runbook',
              ref: 'LEG-11',
              title: 'Access-request runbook is missing',
              detail: `${FILES.accessRunbook} does not exist; LEG-11 relies on it for a full copy of a person's data`,
              file: FILES.accessRunbook,
            },
          ]
        : [],
  },
];

/** The stable key a finding's fix task carries in `finding`: probe, legal number (else the old id), sub-check. */
export const findingKey = (f) => [f.probe, f.legal ?? f.ref ?? 'repo', ...(f.key ? [f.key] : [])].join(':');

/** Runs every probe; returns findings `{probe, legal, ref?, key?, title, detail, file?}` in probe order. */
export function runProbes(store, read, list) {
  const byWas = new Map(store.legal.flatMap((l) => (l.was ?? []).map((id) => [id, l.number])));
  return PROBES.flatMap((p) =>
    p.run({ store, read, list }).map((f) => ({ ...f, legal: f.legal ?? byWas.get(f.ref) ?? null })),
  );
}

/**
 * Gives every finding an open fix task. A finding whose key has an open task (status not done or dropped) reuses it;
 * otherwise a task is created in the Legal compliance epic, milestone pilot. Returns a new store, the findings with
 * their task numbers (in the `legal-findings.json` shape) and the created task numbers.
 */
export function applyFindings(store, findings, date) {
  const epic = store.epics.find((e) => e.title === LEGAL_EPIC);
  if (!epic) throw new Error(`the "${LEGAL_EPIC}" epic does not exist`);
  const next = structuredClone(store);
  const created = [];
  let last = Math.max(0, ...next.tasks.map((t) => t.number));
  const out = findings.map((f) => {
    const key = findingKey(f);
    let task = next.tasks.find((t) => t.finding === key && !CLOSED_TASK.includes(t.status));
    if (!task) {
      task = {
        number: ++last,
        title: f.title,
        epic: epic.number,
        milestone: 'pilot',
        status: 'todo',
        needs: { questions: [], tasks: [], legal: f.legal == null ? [] : [f.legal], acceptance: [], tests: [] },
        evidence: '—',
        history: [{ date, note: 'Created by the legal check' }],
        was: [],
        sources: [],
        alsoEpics: [],
        finding: key,
      };
      next.tasks.push(task);
      created.push(task.number);
    }
    return {
      probe: f.probe,
      legal: f.legal,
      title: f.title,
      detail: f.detail,
      ...(f.file ? { file: f.file } : {}),
      task: task.number,
    };
  });
  return { store: next, findings: out, created };
}

/** The whole check on a store and a file reader, without writing. */
export function legalCheck(store, read, list, date) {
  return applyFindings(store, runProbes(store, read, list), date);
}

const listDir = (root) => (rel) => (existsSync(`${root}/${rel}`) ? readdirSync(`${root}/${rel}`) : []);

function main() {
  const { root, date } = parseArgs(process.argv.slice(2));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`--date must be YYYY-MM-DD, got ${JSON.stringify(date)}`);
  const store = loadStore(root);
  const result = legalCheck(store, fileReader(root), listDir(root), date);
  writeFileSync(
    `${root}/planning/legal-findings.json`,
    `${JSON.stringify({ ranOn: date, findings: result.findings }, null, 2)}\n`,
  );
  if (result.created.length) writeFileSync(`${root}/planning/tasks.json`, fileText('tasks', result.store.tasks));
  const byProbe = new Map();
  for (const f of result.findings) byProbe.set(f.probe, (byProbe.get(f.probe) ?? 0) + 1);
  console.log(
    `legal:check: ${result.findings.length} finding(s)` +
      (byProbe.size ? ` (${[...byProbe].map(([p, n]) => `${p} ${n}`).join(', ')})` : '') +
      `; ${result.created.length} task(s) created${result.created.length ? `: ${result.created.join(', ')}` : ''}. ` +
      'Findings never block work; see planning/legal-findings.json',
  );
}

if (isMain(import.meta.url)) {
  try {
    main();
  } catch (e) {
    console.error(`legal:check could not run: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
