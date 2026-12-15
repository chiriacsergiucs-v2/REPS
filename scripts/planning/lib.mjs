// Shared helpers for the planning store (owner decision 2026-12-15, `planning/README.md`): markdown table and block
// parsing used by the one-time migration, and the definitions scan used by the lossless check.
import { readFileSync } from 'node:fs';

export const read = (file) => readFileSync(file, 'utf8');
export const readJson = (file) => JSON.parse(read(file));

/** Splits one markdown table row into trimmed cells; an escaped pipe (`\|`) stays inside its cell. */
export function cells(line) {
  const out = [];
  let cur = '';
  const body = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '\\' && body[i + 1] === '|') {
      cur += '\\|';
      i++;
    } else if (body[i] === '|') {
      out.push(cur.trim());
      cur = '';
    } else cur += body[i];
  }
  out.push(cur.trim());
  return out;
}

/** Every table row of `text` whose first cell is exactly an id matching `re` (anchored), with its line. */
export function rows(text, re) {
  const found = [];
  for (const line of text.split('\n')) {
    if (!line.startsWith('| ')) continue;
    const c = cells(line);
    if (new RegExp(`^${re.source}$`).test(c[0])) found.push({ id: c[0], cells: c, line });
  }
  return found;
}

/** Heading blocks: from a heading line matching `re` (capture 1 = id, 2 = title) to the next heading of the same or
 * a higher level. Returns the block text verbatim (no trailing blank lines). */
export function blocks(text, level, re) {
  const lines = text.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(re);
    if (!m || !lines[i].startsWith('#'.repeat(level) + ' ')) continue;
    let j = i + 1;
    while (j < lines.length) {
      const h = lines[j].match(/^(#{1,6}) /);
      if (h && h[1].length <= level) break;
      j++;
    }
    while (j > i + 1 && lines[j - 1].trim() === '') j--;
    out.push({ id: m[1], title: (m[2] ?? '').trim(), text: lines.slice(i, j).join('\n'), start: i });
  }
  return out;
}

/** Bullet fields of a block: `- Name: value` with indented continuation lines. */
export function bullets(block) {
  const out = {};
  let key = null;
  for (const line of block.split('\n')) {
    const m = line.match(/^- ([A-Z][A-Za-z ]+?):\s?(.*)$/);
    if (m) {
      key = m[1];
      out[key] = m[2];
    } else if (key && /^ {2,}\S/.test(line)) out[key] += ' ' + line.trim();
    else if (!line.trim()) key = null;
  }
  return out;
}

export const ids = (text, prefix) => [...new Set((text.match(new RegExp(`\\b${prefix}-\\d+\\b`, 'g')) ?? []))];

/** The id families the frozen sources define, with where and how each is defined. Used by the migration and,
 * independently of its parsers, by the lossless check. `json` entries name a JSON file and the array path. */
export const DEFINITIONS = [
  { family: 'WP', json: 'docs/flow-07/work-packages.json', path: [] },
  { family: 'WP', file: 'docs/backlog.md', row: /WP-\d+/ },
  { family: 'PT', file: 'docs/research/ritm-implementation-plan.md', heading: /^##### (PT-\d+) / },
  { family: 'PF', file: 'docs/research/ritm-feature-proposals.md', row: /PF-\d+/ },
  { family: 'PF', file: 'docs/research/ritm-feature-proposals.md', heading: /^#### (PF-\d+) / },
  { family: 'PM', file: 'docs/research/ritm-implementation-plan.md', heading: /^### (PM-\d+) / },
  { family: 'PA', file: 'docs/research/ritm-implementation-plan.md', row: /PA-\d+/ },
  { family: 'PO', file: 'docs/research/ritm-implementation-plan.md', row: /PO-\d+/ },
  { family: 'PRK', file: 'docs/research/ritm-implementation-plan.md', row: /PRK-\d+/ },
  { family: 'ED', file: 'docs/research/ritm-implementation-plan.md', heading: /^#### (ED-\d+) / },
  { family: 'OD', file: 'docs/flow-04/adr/ADR-000-index.md', row: /OD-\d+/ },
  { family: 'OD', file: 'docs/flow-10/owner-decisions.md', row: /OD-\d+/ },
  { family: 'OA', file: 'docs/flow-07/roadmap.md', row: /OA-\d+/ },
  { family: 'OA', file: 'docs/flow-06/environments-and-operations.md', row: /OA-\d+/ },
  { family: 'OPEN', file: 'docs/flow-03/decisions.md', row: /OPEN-\d+/ },
  { family: 'OPEN', file: 'docs/flow-04/data-model.md', row: /OPEN-\d+/ },
  { family: 'OPEN', file: 'docs/flow-10/owner-decisions.md', row: /OPEN-\d+/ },
  { family: 'G', file: 'docs/gaps.md', row: /G-\d+/ },
  { family: 'G', file: 'docs/gaps-archive.md', row: /G-\d+/ },
  { family: 'GAP', file: 'docs/flow-01/gap-register.md', row: /GAP-\d+/ },
  { family: 'LEG', file: 'docs/flow-06/legal-and-privacy.md', row: /LEG-\d+/ },
  { family: 'WS', json: 'docs/research/dashboard/workspace/work-packages.json', path: ['packages'] },
  { family: 'WS', file: 'docs/research/dashboard/workspace/backlog.md', row: /WS-\d+/ },
  { family: 'DP', json: 'docs/research/dashboard/workspace/delivery-packages.json', path: ['packages'] },
  { family: 'DP', file: 'docs/research/dashboard/workspace/delivery-backlog.md', row: /DP-\d+/ },
];

/** All defined ids per family, read straight from the frozen sources. */
export function definedIds(root = '.') {
  const byFamily = new Map();
  const add = (family, id) => {
    if (!byFamily.has(family)) byFamily.set(family, new Set());
    byFamily.get(family).add(id);
  };
  for (const d of DEFINITIONS) {
    if (d.json) {
      let v = readJson(`${root}/${d.json}`);
      for (const k of d.path) v = v[k];
      for (const o of v) add(d.family, o.id);
      continue;
    }
    const text = read(`${root}/${d.file}`);
    if (d.row) for (const r of rows(text, d.row)) add(d.family, r.id);
    if (d.heading)
      for (const line of text.split('\n')) {
        const m = line.match(d.heading);
        if (m) add(d.family, m[1]);
      }
  }
  return byFamily;
}
