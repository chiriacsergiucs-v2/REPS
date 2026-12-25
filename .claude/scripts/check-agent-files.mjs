#!/usr/bin/env node
// Agent-file check (WP-010; docs/flow-07/skills.md §1-§2, operating-model.md §1.2, QG-11). Fails when:
// - a `pnpm …` or `node …` command named in CLAUDE.md, AGENTS.md or a skill (vendored ones excepted) does not exist (a pnpm script missing from
//   package.json, or a node script file missing); pnpm built-ins `install`, `exec` and `audit` are accepted;
// - the Commands table of CLAUDE.md is missing, or a CLAUDE.md section of skills.md §1.2 is missing;
// - a permission in .claude/settings.json is not a command of the Commands table (WP-010 boundary);
// - AGENTS.md is more than one line pointing to CLAUDE.md (skills.md §1.1);
// - one of the seven skills (D-705) is missing, has no name/description front matter, lacks a required section, cites
//   no QG id or an undefined one, or does not cite skills.md;
// - a vendored skill listed in .claude/vendored-skills.json lacks source, sha or licence, or has no SKILL.md (D-717);
//   vendored skills are third-party text and are not checked for commands, paths or QG rule text;
// - any other skill folder (the owner's own skills beside the seven; no cap, D-733) has no SKILL.md or no name and
//   description front matter, where the name is the folder name;
// - an agent file restates QG rule text: any run of 8 words of a QG rule cell appears in it (operating-model.md §1.2);
// - a cited `docs/`, `scripts/`, `planning/`, `.claude/` or `.github/` path does not exist.
// A negative self-test runs first: corrupted in-memory copies of the real files must each fail.
// Usage: node .claude/scripts/check-agent-files.mjs [--list-local]
//   --list-local prints the Commands table rows whose "Runs in" includes Local, one command per line.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import process from 'node:process';
import { isMain } from '../../scripts/lib/is-main.mjs';

export const SKILLS = ['build', 'architecture-validation', 'test', 'feature', 'review', 'documentation', 'release'];
const SKILL_SECTIONS = [
  '## When to use',
  '## When not to use',
  '## Steps',
  '## Checks',
  '## Gates enforced',
  '## Done when',
];
const CLAUDE_SECTIONS = [
  '## Product',
  '## Read first',
  '## Stack',
  '## Repository layout',
  '## Commands',
  '## Precedence',
  '## Hard rules',
  '## Modes',
  '## Git and merge',
  '## Evidence',
  '## Skills',
];
const PNPM_BUILTINS = new Set(['install', 'exec', 'audit']);
const SELF = 'node .claude/scripts/check-agent-files.mjs';
const VENDORED = '.claude/vendored-skills.json';
const SHINGLE = 8;

const read = (p) => readFileSync(p, 'utf8');

export function load() {
  const skills = {};
  const dir = '.claude/skills';
  for (const name of existsSync(dir) ? readdirSync(dir) : []) {
    const p = `${dir}/${name}/SKILL.md`;
    skills[name] = existsSync(p) ? read(p) : null;
  }
  return {
    claude: existsSync('CLAUDE.md') ? read('CLAUDE.md') : '',
    agents: existsSync('AGENTS.md') ? read('AGENTS.md') : '',
    settings: existsSync('.claude/settings.json') ? read('.claude/settings.json') : '{}',
    skills,
    scripts: JSON.parse(read('package.json')).scripts ?? {},
    qg: read('docs/flow-06/quality-gates.md'),
    vendored: existsSync(VENDORED) ? read(VENDORED) : '{"skills":{}}',
    exists: existsSync,
  };
}

export function parseCommands(md) {
  const start = md.indexOf('\n## Commands');
  if (start < 0) return { rows: [], errors: ['CLAUDE.md: no "## Commands" section'] };
  const rest = md.slice(start + 1);
  const end = rest.indexOf('\n## ');
  const lines = (end < 0 ? rest : rest.slice(0, end)).split('\n').filter((l) => l.startsWith('|'));
  const cells = (l) =>
    l
      .slice(1, l.endsWith('|') ? -1 : undefined)
      .split('|')
      .map((c) => c.trim());
  if (lines.length < 3) return { rows: [], errors: ['CLAUDE.md: the Commands section has no table rows'] };
  const head = cells(lines[0]);
  const ci = head.indexOf('Command');
  const ri = head.indexOf('Runs in');
  if (ci < 0 || ri < 0)
    return { rows: [], errors: ['CLAUDE.md: Commands table needs "Command" and "Runs in" columns'] };
  const rows = [];
  const errors = [];
  for (const l of lines.slice(2)) {
    const c = cells(l);
    const m = c[ci]?.match(/^`([^`]+)`$/);
    if (!m) errors.push(`CLAUDE.md: Commands row "${l}" needs exactly one command in backticks`);
    else rows.push({ check: c[0], command: m[1], runsIn: c[ri] });
  }
  return { rows, errors };
}

export function commandProblem(cmd, scripts, exists) {
  const t = cmd.trim().split(/\s+/);
  if (t[0] === 'pnpm') {
    const i = t[1] === 'run' ? 2 : 1;
    const name = t[i];
    if (!name) return 'names no pnpm script';
    if (i === 1 && PNPM_BUILTINS.has(name)) return null;
    return Object.hasOwn(scripts, name) ? null : `pnpm script "${name}" is not in package.json scripts`;
  }
  if (t[0] === 'node') return t[1] && exists(t[1]) ? null : `node script ${t[1]} does not exist`;
  return 'is not a pnpm or node command';
}

const spans = (text) => [...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);
const words = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, ' ')
    .split(' ')
    .filter(Boolean);
const shingles = (ws) => {
  const s = new Set();
  for (let i = 0; i + SHINGLE <= ws.length; i++) s.add(ws.slice(i, i + SHINGLE).join(' '));
  return s;
};

export function qgRules(qg) {
  const out = {};
  for (const l of qg.split('\n')) {
    const m = l.match(/^\|\s*(QG-\d{2})\s*\|(.*?)\|/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

export function analyze(d) {
  const errors = [];
  const files = { 'CLAUDE.md': d.claude, 'AGENTS.md': d.agents };
  for (const [name, text] of Object.entries(d.skills))
    if (text !== null && SKILLS.includes(name)) files[`.claude/skills/${name}/SKILL.md`] = text;

  for (const s of CLAUDE_SECTIONS) if (!d.claude.includes(`\n${s}\n`)) errors.push(`CLAUDE.md: missing section "${s}"`);
  const { rows, errors: tableErrors } = parseCommands(d.claude);
  errors.push(...tableErrors);
  if (rows.length === 0 && tableErrors.length === 0) errors.push('CLAUDE.md: the Commands table is empty');

  // Every command named anywhere in the agent files and the repo-owned skills exists.
  let vendored = {};
  try {
    vendored = JSON.parse(d.vendored).skills ?? {};
  } catch (e) {
    errors.push(`${VENDORED}: not JSON (${e.message})`);
  }
  const commandFiles = { ...files };
  for (const [name, text] of Object.entries(d.skills))
    if (text !== null && !Object.hasOwn(vendored, name)) commandFiles[`.claude/skills/${name}/SKILL.md`] = text;
  for (const [file, text] of Object.entries(commandFiles))
    for (const s of spans(text))
      if (/^(pnpm|node)\s/.test(s)) {
        const p = commandProblem(s, d.scripts, d.exists);
        if (p) errors.push(`${file}: \`${s}\` ${p}`);
      }

  // Cited repository paths exist.
  for (const [file, text] of Object.entries(files))
    for (const s of spans(text)) {
      const p = s.replace(/\/$/, '');
      if (/^(docs|scripts|planning|\.claude|\.github)\/[^\s<>*]+$/.test(s) && !d.exists(p))
        errors.push(`${file}: path ${s} not found`);
    }

  // AGENTS.md is one pointer line.
  const agentLines = d.agents.split('\n').filter((l) => l.trim());
  if (agentLines.length !== 1 || !d.agents.includes('CLAUDE.md'))
    errors.push(`AGENTS.md: must be one line pointing to CLAUDE.md (found ${agentLines.length} lines)`);

  // Permissions are the Commands table only.
  const allowed = [...rows.map((r) => r.command), SELF];
  let settings;
  try {
    settings = JSON.parse(d.settings);
  } catch (e) {
    errors.push(`.claude/settings.json: not JSON (${e.message})`);
    settings = {};
  }
  for (const entry of settings.permissions?.allow ?? []) {
    const m = entry.match(/^Bash\((.+)\)$/);
    if (!m) {
      errors.push(`.claude/settings.json: "${entry}" is not a Bash command of the Commands table`);
      continue;
    }
    const ok = m[1].endsWith(':*') ? allowed.some((c) => c.startsWith(m[1].slice(0, -2))) : allowed.includes(m[1]);
    if (!ok) errors.push(`.claude/settings.json: "${entry}" is not a command of the Commands table`);
  }

  // The seven skills.
  const rules = qgRules(d.qg);
  for (const name of SKILLS) {
    const text = d.skills[name];
    const f = `.claude/skills/${name}/SKILL.md`;
    if (!text) {
      errors.push(`${f}: missing`);
      continue;
    }
    const fm = text.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/);
    if (!fm) errors.push(`${f}: needs front matter with name and description`);
    else {
      if (fm[1].trim() !== name) errors.push(`${f}: front matter name "${fm[1]}" is not "${name}"`);
      if (!/Do not use/.test(fm[2])) errors.push(`${f}: description must say when not to use it`);
    }
    for (const s of SKILL_SECTIONS) if (!text.includes(`\n${s}\n`)) errors.push(`${f}: missing section "${s}"`);
    const cited = [...new Set(text.match(/QG-\d{2}/g) ?? [])];
    if (cited.length === 0) errors.push(`${f}: cites no QG id`);
    for (const id of cited) if (!rules[id]) errors.push(`${f}: cites undefined ${id}`);
    if (!text.includes('docs/flow-07/skills.md')) errors.push(`${f}: does not cite docs/flow-07/skills.md`);
  }
  // Vendored third-party skills (D-717).
  for (const [name, v] of Object.entries(vendored)) {
    if (SKILLS.includes(name)) errors.push(`${VENDORED}: "${name}" is one of the seven skills, not vendored`);
    for (const k of ['source', 'sha', 'licence']) if (!v?.[k]) errors.push(`${VENDORED}: "${name}" has no ${k}`);
    if (!d.skills[name]) errors.push(`${VENDORED}: "${name}" has no .claude/skills/${name}/SKILL.md`);
  }
  // Any other skill folder is an owner skill (D-733): no cap, but it must be a well-formed skill.
  for (const [name, text] of Object.entries(d.skills)) {
    if (SKILLS.includes(name) || Object.hasOwn(vendored, name)) continue;
    const f = `.claude/skills/${name}/SKILL.md`;
    if (!text) {
      errors.push(`${f}: missing`);
      continue;
    }
    const fm = text.match(/^---\nname: (.+)\ndescription: (.+)\n---\n/);
    if (!fm) errors.push(`${f}: needs front matter with name and description`);
    else if (fm[1].trim().replace(/^["']|["']$/g, '') !== name)
      errors.push(`${f}: front matter name "${fm[1]}" is not "${name}"`);
  }

  // No QG rule text restated (one source per rule).
  const ruleShingles = Object.entries(rules).map(([id, t]) => [id, shingles(words(t))]);
  for (const [file, text] of Object.entries(files)) {
    const own = shingles(words(text));
    for (const [id, set] of ruleShingles) {
      const hit = [...set].find((s) => own.has(s));
      if (hit) errors.push(`${file}: restates ${id} rule text ("${hit}"); cite ${id} instead`);
    }
  }
  return { errors, rows };
}

function selfTest(base) {
  const baseErrors = new Set(analyze(base).errors);
  const firstRule = Object.values(qgRules(base.qg))[0];
  const defects = [
    ['missing pnpm script', { claude: base.claude.replace('`pnpm lint`', '`pnpm lint-nothing`') }, /lint-nothing/],
    ['missing node script', { agents: base.agents + '\nRun `node scripts/no-such-file.mjs`.\n' }, /no-such-file/],
    [
      'broadened permission',
      { settings: JSON.stringify({ permissions: { allow: ['Bash(pnpm dev)'] } }) },
      /Bash\(pnpm dev\)/,
    ],
    ['restated QG rule', { skills: { ...base.skills, build: `${base.skills.build}\n${firstRule}\n` } }, /restates QG-/],
    [
      'skill section missing',
      { skills: { ...base.skills, test: (base.skills.test ?? '').replace('\n## Done when\n', '\n') } },
      /test\/SKILL\.md: missing section/,
    ],
    [
      'missing script in an owner skill',
      {
        skills: {
          ...base.skills,
          'no-such-pack': '---\nname: no-such-pack\ndescription: x\n---\n`pnpm no-such-owner-script`\n',
        },
      },
      /no-such-owner-script/,
    ],
    ['AGENTS.md with rules', { agents: `${base.agents}Never push to main.\n` }, /AGENTS\.md: must be one line/],
    [
      'owner skill without description',
      { skills: { ...base.skills, 'no-such-pack': '---\nname: no-such-pack\n---\n' } },
      /no-such-pack/,
    ],
    [
      'vendored skill without licence',
      { vendored: JSON.stringify({ skills: { 'no-such-pack': { source: 'x', sha: 'y' } } }) },
      /no licence/,
    ],
    ['Commands table removed', { claude: base.claude.replace('\n## Commands\n', '\n## Orders\n') }, /Commands/],
  ];
  const missed = [];
  for (const [label, patch, re] of defects) {
    const errs = analyze({ ...base, ...patch }).errors.filter((e) => !baseErrors.has(e));
    if (!errs.some((e) => re.test(e))) missed.push(label);
  }
  return { count: defects.length, missed };
}

if (isMain(import.meta.url)) {
  const base = load();
  if (process.argv.includes('--list-local')) {
    const { rows, errors } = parseCommands(base.claude);
    if (errors.length) {
      process.stderr.write(errors.join('\n') + '\n');
      process.exit(1);
    }
    for (const r of rows) if (/\bLocal\b/.test(r.runsIn)) process.stdout.write(`${r.command}\n`);
    process.exit(0);
  }
  const st = selfTest(base);
  if (st.missed.length) {
    process.stderr.write(`agent files: self-test FAILED; defects not caught: ${st.missed.join(', ')}\n`);
    process.exit(1);
  }
  const { errors, rows } = analyze(base);
  if (errors.length) {
    process.stderr.write(`agent files: ${errors.length} problem(s)\n${errors.map((e) => `- ${e}`).join('\n')}\n`);
    process.exit(1);
  }
  const perms = JSON.parse(base.settings).permissions?.allow?.length ?? 0;
  process.stdout.write(
    `agent files: self-test passed (${st.count} injected defects caught); CLAUDE.md ${rows.length} commands all in ` +
      `package.json or pnpm built-ins; ${SKILLS.length} skills complete; ` +
      `${Object.keys(JSON.parse(base.vendored).skills ?? {}).length} vendored skills listed; ${perms} permissions all from the Commands ` +
      `table; no QG rule text restated\n`,
  );
}
