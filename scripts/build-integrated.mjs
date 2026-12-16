#!/usr/bin/env node
// FLOW 09: assemble the integrated baseline DRAFT from the baseline and the FLOW 01–09 outputs.
// The output embeds every source verbatim (headings demoted), so no cross-file reading is required.
// The output is not tracked by git (D-725): it is built on demand with `pnpm docs:integrated`, and the build is
// exercised by tests/docs/integrated-build.test.mjs.
// Usage: node scripts/build-integrated.mjs [--out <path>]
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const outFlag = process.argv.indexOf('--out');
const OUT = outFlag > 0 ? process.argv[outFlag + 1] : 'docs/flow-09/integrated-baseline-draft.md';
const BASELINE = 'docs/baseline/Ritm-baseline.md';
const sha = (s) => createHash('sha256').update(s).digest('hex');
const read = (p) => readFileSync(p, 'utf8');

// Demote markdown headings outside fenced code by `by` levels (max h6).
function demote(text, by) {
  let fence = null;
  return text
    .split('\n')
    .map((line) => {
      const m = line.match(/^(\s*)(`{3,}|~{3,})/);
      if (m) {
        if (!fence) fence = m[2][0];
        else if (m[2][0] === fence) fence = null;
        return line;
      }
      if (fence) return line;
      const h = line.match(/^(#{1,6})(\s.*)$/);
      if (!h) return line;
      return '#'.repeat(Math.min(6, h[1].length + by)) + h[2];
    })
    .join('\n');
}

// ADRs live in docs/adr (pending, in progress) and docs/adr-done (merged); D-731.
const adrs = ['docs/adr', 'docs/adr-done']
  .flatMap((d) =>
    readdirSync(d)
      .filter((f) => f.endsWith('.md'))
      .map((f) => `${d}/${f}`),
  )
  .sort((a, b) => a.split('/').pop().localeCompare(b.split('/').pop()));

// The 30 sections APF FLOW 09 requires, in its order, with the sources embedded in each.
const SECTIONS = [
  ['Product vision and scope', ['generated:scope']],
  [
    'Knowledge audit',
    ['docs/flow-01/source-manifest.md', 'docs/flow-01/knowledge-audit.md', 'docs/flow-01/gap-register.md'],
  ],
  ['Furniture Builder reference', ['docs/flow-01/engineering-reference.md', 'docs/flow-01/delivery-trace.md']],
  ['Requirements', ['docs/flow-02/feature-register.md']],
  ['Feature eligibility', ['docs/flow-02/eligibility-method.md']],
  ['Domains', ['docs/flow-04/domains.md']],
  ['Rules', ['docs/flow-03/business-rules.md']],
  ['Functional specifications', ['docs/flow-03/functional-specs.md', 'docs/flow-03/state-models.md']],
  ['Journeys', ['docs/flow-03/journeys.md']],
  [
    'UI',
    ['docs/flow-05/navigation.md', 'docs/flow-05/screens.md', 'docs/flow-05/components.md', 'docs/flow-05/ui-tests.md'],
  ],
  ['Architecture', ['docs/flow-04/architecture.md']],
  ['Data', ['docs/flow-04/data-model.md']],
  ['Integrations', ['docs/flow-04/contracts.md']],
  ['Technical decisions', ['docs/flow-03/decisions.md', 'docs/flow-04/reconciliation.md', ...adrs]],
  ['Repository', ['generated:repository']],
  ['Operating model', ['docs/flow-07/operating-model.md', 'docs/flow-07/change-management.md']],
  ['Agents and skills', ['docs/flow-07/skills.md']],
  ['Roadmap', ['docs/flow-07/roadmap.md', 'docs/flow-08/scope-resolver.md']],
  ['Work packages', ['docs/flow-07/work-packages.md']],
  ['Engineering standards', ['docs/flow-06/quality-gates.md']],
  ['Tests', ['docs/flow-06/test-matrix.md']],
  ['Security and privacy', ['docs/flow-06/threat-model.md', 'docs/flow-06/legal-and-privacy.md']],
  ['CI/CD and deployment', ['docs/flow-06/environments-and-operations.md']],
  ['Production operations', ['generated:operations']],
  ['Risks', ['docs/flow-06/risk-register.md']],
  ['Traceability', ['generated:traceability', 'docs/flow-01/traceability-seed.md']],
  ['Open decisions', ['docs/apf/review.md']],
  ['Release checklist', ['generated:release']],
  [
    'Validation and change history',
    [
      'docs/flow-01/stage-report.md',
      'docs/flow-02/stage-report.md',
      'docs/flow-03/stage-report.md',
      'docs/flow-04/stage-report.md',
      'docs/flow-05/stage-report.md',
      'docs/flow-06/stage-report.md',
      'docs/flow-07/stage-report.md',
      'docs/flow-08/stage-report.md',
      ...['corrections-A.md', 'corrections-B.md', 'corrections-C.md', 'stage-report.md']
        .map((f) => `docs/flow-09/${f}`)
        .filter(existsSync),
    ],
  ],
];

const features = JSON.parse(read('docs/flow-02/features.json'));
const wps = JSON.parse(read('docs/flow-07/work-packages.json'));

const GENERATED = {
  scope() {
    const by = {};
    for (const f of features) by[f.classification] = (by[f.classification] ?? 0) + 1;
    const rows = Object.entries(by)
      .sort()
      .map(([k, v]) => `| ${k} | ${v} |`)
      .join('\n');
    return `The product vision, users, positioning and the pilot (5 trainers × 3 clients for 4 weeks) are stated in
Part I, the baseline, which is embedded unchanged. This part does not restate them.

V1 scope is **not approved**. The eligible set below is the input to FLOW 10, where the owner selects features
(Gate E). Eligibility is not approval.

| Classification | Features |
| --- | --- |
${rows}
| **total** | ${features.length} |

Eligible classes are foundational, v1-standalone and v1-prereq. Every V1 closure contains F-001, F-003 and F-013
(test \`tests/resolver.test.mjs\`).`;
  },
  repository() {
    return `Repository \`chiriacsergiucs-v2/RitM\`. Until Gate E it holds documents and checks only; no application code
(D-005). Layout:

| Path | Content |
| --- | --- |
| \`docs/apf/\` | The authoritative APF (sha256 checked) and its review log |
| \`docs/baseline/\` | The uploaded baseline, unchanged |
| \`docs/flow-01/\` … \`docs/flow-09/\` | One folder per APF stage, each with a \`stage-report.md\` |
| \`docs/flow-02/features.json\` | The feature register (single source for features and scores) |
| \`docs/flow-07/work-packages.json\` | The work packages (single source for packages) |
| \`docs/backlog.md\`, \`docs/gaps.md\`, \`docs/gaps-archive.md\` | The work ledger and the gap ledger with its archive (WP-014) |
| \`scripts/scope/resolver.mjs\` | The pure scope resolver used by the dashboard and FLOW 10 (moved from \`src/scope/\`, RV4-030) |
| \`scripts/\` | Document, id, coverage, work-package and ledger checks, the dashboard builder and this integration builder |
| \`tests/\` | node:test tests of the resolver and the domain edges |
| \`goals/\` | The goal file and its run reports |
| \`.github/workflows/docs-check.yml\` | CI: every check above on pull requests and pushes to main |

The application layout after Gate E is defined in Architecture (components) and Operating model.`;
  },
  operations() {
    return `Production operations (environments, secrets, monitoring, failure modes, rollback, backup restore rehearsal,
owner actions and the pilot instruments) are specified in CI/CD and deployment above, sections 1–12 of
\`environments-and-operations.md\`, embedded there once to keep one source per rule. Operational risks are in Risks.`;
  },
  traceability() {
    const map = {};
    for (const w of wps) for (const id of w.featureIds ?? []) (map[id] ??= []).push(w.id);
    const rows = features
      .filter((f) => ['foundational', 'v1-standalone', 'v1-prereq'].includes(f.classification))
      .map((f) => `| ${f.id} | ${f.name} | ${f.classification} | ${(map[f.id] ?? ['—']).join(', ')} |`)
      .join('\n');
    return `Feature to work package, for every V1-eligible feature (generated from \`features.json\` and
\`work-packages.json\`). Acceptance criteria (AC-F###-nn) are in Functional specifications, tests (T-###) in Tests,
screens (SCR-###) in UI; each carries the feature id.

| Feature | Name | Classification | Work packages |
| --- | --- | --- | --- |
${rows}`;
  },
  release() {
    return `The release checklist is assembled from three embedded sources; none is restated here:

1. Quality gates (Engineering standards): every gate green on the release commit.
2. Release checklist hooks (CI/CD and deployment, section 10) and the backup restore rehearsal (section 9).
3. Release, deployment and evidence (Operating model, section 6): pushed ≠ merged ≠ deployed ≠ live-verified.

Before the first production release: Gate E (owner scope approval, FLOW 10), owner decisions OD-1..OD-5 and owner
actions in Open decisions, then Gates F and G (FLOW 11–14).`;
  },
};

const baseline = read(BASELINE);
const parts = [];
const sources = [];
parts.push(`# Ritm — integrated baseline (DRAFT, not an authoritative revision)

> **DRAFT.** Generated by \`node scripts/build-integrated.mjs\`. Do not edit by hand.
> It is not a completed revision of the library baseline, for two reasons (APF FLOW 09: "If unable to safely
> integrate, produce clearly labeled draft and blocker report"):
>
> - **GAP-006:** the library's latest revision cannot be read from this session, so concurrent revisions cannot be
>   reconciled. Part I is the owner's upload of 2026-12-08 (sha256 \`${sha(baseline)}\`).
> - **GAP-003:** the result cannot be saved to the Ritm project library from this session; the owner must upload it.
>
> \`[B:n]\` citations everywhere refer to lines of \`docs/baseline/Ritm-baseline.md\`, not to lines of this file.

## Blocker report

| Blocker | Effect | Unblocked by |
| --- | --- | --- |
| GAP-006 latest library revision unverified | Concurrent revisions are not reconciled | The owner confirms the upload is the latest revision, or uploads the latest |
| GAP-003 no write access to the library | The draft is not saved as a library revision | The owner uploads this file to the project library |
| Gate E pending | V1 scope is not approved; FLOW 10–14 do not run | The owner's feature selection (FLOW 10) |
| OD-1..OD-5 open | The physical layer (backend, email, hosting, backups, legal basis) is proposed, not decided | The owner's decisions in Open decisions |

## Contents

- Part I — Baseline (embedded unchanged)
- Part II — V1 delivery specification
${SECTIONS.map(([t], i) => `  - ${i + 1}. ${t}`).join('\n')}
- Sources and hashes
`);
parts.push(`# Part I — Baseline (embedded unchanged, headings demoted one level)\n\n${demote(baseline, 1)}`);
sources.push([BASELINE, sha(baseline)]);
parts.push('# Part II — V1 delivery specification');
SECTIONS.forEach(([title, srcs], i) => {
  const body = srcs.map((s) => {
    if (s.startsWith('generated:')) return GENERATED[s.slice(10)]();
    const t = read(s);
    sources.push([s, sha(t)]);
    return `<!-- source: ${s} -->\n\n${demote(t, 2)}`;
  });
  parts.push(`## ${i + 1}. ${title}\n\n${body.join('\n\n')}`);
});
parts.push(
  `# Sources and hashes\n\n| Source | sha256 |\n| --- | --- |\n${sources.map(([p, h]) => `| \`${p}\` | \`${h.slice(0, 16)}\` |`).join('\n')}`,
);

const out = parts.join('\n\n').trimEnd() + '\n';
writeFileSync(OUT, out);
console.log(`wrote ${OUT} (${out.split('\n').length} lines, ${sources.length} sources)`);
