#!/usr/bin/env node
// G-004 (RV1-013): every default of a feature in docs/flow-02/features.json that cites a decision, an open item or an
// ADR carries it in the structured field `defaultRef` (array of ids), and each id resolves to a definition in the docs
// (decisions.md rows, OPEN rows, ADR files) as check-ids.mjs defines it. The text of `defaults` and `defaultRef` must
// name the same ids, so a default cannot drift from its decision unnoticed.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { definitions, isScanned } from './check-ids.mjs';
import { isMain } from './lib/is-main.mjs';

export const REF = /^(?:D-\d{3}|OPEN-\d{3}|ADR-\d{3})$/;
const CITED = /\b(?:D-\d{3}|OPEN-\d{3}|ADR-\d{3})\b/g;

/** @param {object[]} features @param {Map<string, unknown>|Set<string>} defined ids that exist. Returns error strings. */
export function checkDefaults(features, defined) {
  const errors = [];
  const has = (id) => (defined instanceof Map ? defined.has(id) : defined.has(id));
  for (const f of features) {
    const refs = f.defaultRef;
    if (refs !== undefined && (!Array.isArray(refs) || !refs.length)) {
      errors.push(`${f.id}: defaultRef must be a non-empty array of ids`);
      continue;
    }
    const cited = new Set((f.defaults ?? []).flatMap((d) => d.match(CITED) ?? []));
    const declared = new Set(refs ?? []);
    if (refs && !(f.defaults ?? []).length) errors.push(`${f.id}: defaultRef without defaults`);
    for (const id of declared) {
      if (!REF.test(id)) errors.push(`${f.id}: defaultRef ${id} is not a D-, OPEN- or ADR- id`);
      else if (!has(id)) errors.push(`${f.id}: defaultRef ${id} does not resolve to a definition`);
      if (!cited.has(id)) errors.push(`${f.id}: defaultRef ${id} is not cited in the defaults text`);
    }
    for (const id of cited) if (!declared.has(id)) errors.push(`${f.id}: defaults cite ${id} but defaultRef omits it`);
  }
  return errors;
}

function load() {
  const files = {};
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (isScanned(p)) files[p] = readFileSync(p, 'utf8');
    }
  };
  walk('docs');
  return { features: JSON.parse(readFileSync('docs/flow-02/features.json', 'utf8')), defined: definitions(files) };
}

if (isMain(import.meta.url)) {
  const { features, defined } = load();
  const errors = checkDefaults(features, defined);
  if (errors.length) {
    console.error(errors.map((e) => `FAIL ${e}`).join('\n'));
    process.exit(1);
  }
  const n = features.filter((f) => f.defaultRef).length;
  console.log(`feature defaults: ${n} features with defaultRef, every reference resolves`);
}
