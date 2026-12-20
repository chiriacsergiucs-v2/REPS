// The stable-id families of docs/ and where an id is defined (Task 814). One table for check-refs, check-ids (and
// check-feature-defaults through it), check-ledgers and check-docs, so the copies cannot drift.

/** Families checked: prefix → regex. ADRs (by file name) and features (features.json) are defined elsewhere. */
export const FAMILIES = {
  AC: /AC-F\d{3}-\d{2}/g,
  BR: /BR-\d{3}/g,
  TV: /TV-\d{3}/g,
  OPEN: /OPEN-\d{3}/g,
  SCR: /SCR-\d{3}/g,
  UIAC: /UIAC-SCR\d{3}-\d{2}/g,
  CMP: /CMP-\d{3}/g,
  T: /\bT-\d{3}\b/g,
  TH: /TH-\d{3}/g,
  QG: /QG-\d{2}/g,
  RISK: /RISK-\d{3}/g,
  WP: /WP-\d{3}/g,
  D: /\bD-\d{3}\b/g,
  KA: /KA-\d{3}/g,
  LEG: /LEG-\d{2}/g,
  GAP: /GAP-\d{3}/g,
  G: /\bG-\d{3}\b/g,
  OD: /\bOD-\d\b/g,
};

/** A definition: the id at the start of a table row (`| ID |`), of a list item (`- ID:`), or in a heading. */
export const defRe = (re) =>
  new RegExp(
    `(?:^\\|\\s*\\**|^\\s*[-*]\\s+\\**|\\*\\*(?=[A-Z]+-[A-Z0-9-]+ [A-Z][a-zA-Z]+\\*\\*)|^(?=[A-Z]+-[A-Z0-9-]+ is not assigned)|^#+\\s+.*?)(${re.source})`,
    'gm',
  );

/** Review passes propose new ids by design (FLOW 09) and the integrated draft embeds them; their sources are checked. */
export const isProposal = (p) =>
  p.startsWith('docs/flow-09/review-pass-') || p === 'docs/flow-09/integrated-baseline-draft.md';

/** The docs files whose ids are checked: not the frozen baseline and APF, not the proposals. */
export const isScanned = (p) =>
  p.startsWith('docs/') &&
  (p.endsWith('.md') || p.endsWith('.json')) &&
  !p.startsWith('docs/baseline/') &&
  !p.startsWith('docs/apf/Reps-V1-APF') &&
  !isProposal(p);
