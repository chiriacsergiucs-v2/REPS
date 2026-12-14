// WS-18: the explicit PT→WP mapping (D-WS-17, FLOW 03 "PT→WP requires explicit validated mapping"). A mapping is
// valid only when a repository document states the link in words that name both the task and exactly one package.
// Nothing is inferred from shared F, T or WP references or from similar text: an entry without such a statement, or
// with any other basis, is rejected. Used by scripts/check-workspace-traceability.mjs and by build-data.mjs.

export const MAPPING_PATH = 'docs/research/dashboard/workspace/pt-wp-mapping.json';
export const EXPLICIT_BASIS = 'explicit-source-statement';
const TOP_KEYS = ['mappings', 'revision', 'schemaVersion'];
const ENTRY_KEYS = ['approval', 'basis', 'package', 'recordedBy', 'source', 'task'];
const SOURCE_KEYS = ['path', 'quote', 'revision'];
const MAX_QUOTE = 200;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keys = (value) =>
  value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value).sort() : null;
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const squash = (value) => value.replace(/\s+/g, ' ');
const idsIn = (value, prefix) => [...new Set(value.match(new RegExp(`\\b${prefix}-\\d+\\b`, 'g')) ?? [])];

/**
 * Errors of a mapping document. `tasks` and `packages` are the known PT and WP ids; `readSource(path)` returns the
 * current text of a repository file or null when it is missing. `readRevision(sha, path)` reads the repository
 * history (G-127): `{ commit: false, shallow }` when the sha names no commit in the history of HEAD (`shallow` when the
 * history is truncated and cannot prove it), else `{ commit: true, text }` with the file's text at that commit or null when the
 * file is absent there. It is called only with a 40-hex sha and a safe path; this module stays pure.
 */
export function validateMapping(mapping, { tasks, packages, readSource, readRevision }) {
  const errors = [];
  if (!same(keys(mapping), TOP_KEYS) || mapping.schemaVersion !== 1) return ['mapping: invalid schema'];
  if (!Number.isInteger(mapping.revision) || mapping.revision < 1) errors.push('mapping: invalid revision');
  if (!Array.isArray(mapping.mappings)) return [...errors, 'mapping: invalid entries'];
  const byTask = new Map();
  for (const [index, entry] of mapping.mappings.entries()) {
    const at = `mapping ${index + 1}`;
    if (!same(keys(entry), ENTRY_KEYS)) {
      errors.push(`${at}: invalid entry keys (no inferred or extra fields)`);
      continue;
    }
    const { task, package: pkg, basis, source, recordedBy, approval } = entry;
    if (typeof task !== 'string' || !/^PT-\d{3}$/.test(task) || !tasks.has(task)) {
      errors.push(`${at}: unknown task ${String(task)}`);
    }
    if (typeof pkg !== 'string' || !/^WP-\d{3}$/.test(pkg) || !packages.has(pkg)) {
      errors.push(`${at}: unknown package ${String(pkg)}`);
    }
    if (basis !== EXPLICIT_BASIS) errors.push(`${at}: inferred mapping rejected (basis ${String(basis)})`);
    if (!text(recordedBy)) errors.push(`${at}: missing recordedBy`);
    const approved =
      same(keys(approval), ['state']) && approval.state === 'pending'
        ? true
        : same(keys(approval), ['date', 'state']) &&
          approval.state === 'owner-approved' &&
          /^\d{4}-\d{2}-\d{2}$/.test(approval.date);
    if (!approved) errors.push(`${at}: invalid approval`);
    if (!same(keys(source), SOURCE_KEYS)) {
      errors.push(`${at}: invalid source provenance`);
    } else {
      const { path, revision, quote } = source;
      const validRevision = typeof revision === 'string' && /^[0-9a-f]{40}$/.test(revision);
      if (!validRevision) errors.push(`${at}: source revision must be a 40-character commit sha`);
      const safePath =
        typeof path === 'string' &&
        /^[\w.-]+(?:\/[\w.-]+)*\.(?:md|json)$/.test(path) &&
        !path.split('/').some((part) => part === '..' || part === '.');
      const body = safePath ? readSource(path) : null;
      if (body === null) errors.push(`${at}: unreadable source ${String(path)}`);
      // G-127: the cited revision must be a commit in history that holds the file; the quote is checked there below.
      // A missing reader or a truncated history is a typed failure, never a pass or a skip.
      let atRevision = null;
      if (validRevision && safePath) {
        if (typeof readRevision !== 'function') {
          errors.push(`${at}: source revision cannot be checked (no history reader)`);
        } else {
          const found = readRevision(revision, path);
          if (!found?.commit) {
            errors.push(
              found?.shallow
                ? `${at}: source revision ${revision} unavailable (shallow history; fetch full history)`
                : `${at}: source revision ${revision} is not a commit in the repository history`,
            );
          } else if (typeof found.text !== 'string') {
            errors.push(`${at}: source ${path} absent at revision ${revision}`);
          } else {
            atRevision = found.text;
          }
        }
      }
      if (!text(quote) || quote.length > MAX_QUOTE) {
        errors.push(`${at}: source quote must be 1–${MAX_QUOTE} characters`);
      } else {
        // The quote must itself name the task and exactly one package: a statement that names only shared F/T ids,
        // only one side, or several packages is not an explicit link.
        if (!idsIn(quote, 'PT').includes(task) || !idsIn(quote, 'WP').includes(pkg)) {
          errors.push(`${at}: source quote does not name ${String(task)} and ${String(pkg)}`);
        }
        if (idsIn(quote, 'WP').length !== 1) errors.push(`${at}: ambiguous source quote names several packages`);
        if (body !== null && !squash(body).includes(squash(quote))) {
          errors.push(`${at}: source quote not found in ${path}`);
        }
        if (atRevision !== null && !squash(atRevision).includes(squash(quote))) {
          errors.push(`${at}: source quote not found in ${path} at revision ${revision}`);
        }
      }
    }
    if (typeof task === 'string') {
      const previous = byTask.get(task);
      if (previous !== undefined) errors.push(`${at}: ambiguous mapping ${task} (${previous} and ${String(pkg)})`);
      else byTask.set(task, String(pkg));
    }
  }
  return errors;
}

/** The PT ids of the implementation plan (one `##### PT-nnn` heading each). */
export function planTaskIds(planText) {
  return new Set([...planText.matchAll(/^##### (PT-\d{3}) /gm)].map((m) => m[1]));
}
