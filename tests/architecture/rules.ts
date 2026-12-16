// The architecture rules EN-1..EN-7 (domains.md › Enforcement; ADR-022 and its FLOW 09 revision) as pure functions
// over a source tree, so the tests can prove each rule on synthetic violations as well as on the real tree.
import { cycles, imports, type Import, type SourceTree } from './source.ts';

/** Domains with a src folder in V1 (measurement since Task 115, with no edge; discovery and commerce are deferred). */
export const SRC_DOMAINS = ['identity', 'measurement', 'consent', 'food', 'strength', 'coaching', 'transfer'] as const;
export type SrcDomain = (typeof SRC_DOMAINS)[number];

/**
 * The V1 TypeScript matrix (domains.md › V1 TypeScript edges). Changing it needs domains.md in the same pull request
 * (EN-7, QG-03). measurement has a src folder since Task 115 and no edge.
 */
export const MATRIX: Record<SrcDomain | 'measurement', readonly string[]> = {
  identity: [],
  measurement: [],
  consent: [],
  food: [],
  strength: [],
  coaching: ['strength', 'food', 'consent'],
  transfer: ['strength', 'food'],
};

/** EN-4: the only kernel files a model file may import (ADR-022 revision RV2-022). */
export const KERNEL = ['result', 'errors', 'ids', 'time', 'decimal', 'categories'].map(
  (n) => `apps/web/src/shared/${n}.ts`,
);

/** EN-5: network APIs and the backend SDK; allowed only under apps/web/src/platform/backend. */
export const NETWORK_DOOR = 'apps/web/src/platform/backend/';
export const NETWORK_APIS = /\bfetch\s*\(|\b(?:XMLHttpRequest|WebSocket|EventSource)\b|\bsendBeacon\b/;
export const BACKEND_SDK = /^@supabase\//;

/** Packages each area may import (UI areas: react; tooling-free kernel and model: none). */
const PACKAGES: Record<string, RegExp> = {
  shared: /^$/,
  platform: /^$/,
  'ui-kit': /^react(?:-dom)?$/,
  app: /^react(?:-dom)?$/,
  main: /^react(?:-dom)?$/,
  domain: /^react(?:-dom)?$/,
  model: /^$/,
};

export type Area =
  | { kind: 'main' | 'app' | 'shared' | 'ui-kit' | 'other' }
  | { kind: 'platform'; sub: string }
  | { kind: 'domain'; domain: string; sub: string };

export function areaOf(path: string): Area {
  // Below apps/web, a source path reads src/<area>/...; parts[1] is the area.
  const parts = path.replace(/^apps\/web\//, '').split('/');
  if (path === 'apps/web/src/main.tsx') return { kind: 'main' };
  if (parts[1] === 'app') return { kind: 'app' };
  if (parts[1] === 'shared') return { kind: 'shared' };
  if (parts[1] === 'ui-kit') return { kind: 'ui-kit' };
  if (parts[1] === 'platform')
    return { kind: 'platform', sub: parts.length > 3 ? (parts[2] ?? '') : (parts[2] ?? '').replace(/\.tsx?$/, '') };
  if (parts[1] === 'domains')
    return { kind: 'domain', domain: parts[2] ?? '', sub: parts.length > 4 ? (parts[3] ?? '') : '' };
  return { kind: 'other' };
}

const isIndex = (path: string) => /^apps\/web\/src\/domains\/[^/]+\/index\.tsx?$/.test(path);
const describe = (i: Import) => `${i.from} imports '${i.specifier}'`;

export type Violation = { rule: string; detail: string };

/** EN-1/EN-2 (matrix), EN-3 (public index), EN-4 (pure model), layer rules and folder names. */
export function checkBoundaries(tree: SourceTree, matrix: Record<string, readonly string[]> = MATRIX): Violation[] {
  const out: Violation[] = [];
  for (const path of Object.keys(tree)) {
    if (/\/(?:utils?|helpers?)\//i.test(path))
      out.push({ rule: 'QG-03', detail: `${path}: no utils or helpers folder` });
    const area = areaOf(path);
    if (area.kind === 'domain' && !(SRC_DOMAINS as readonly string[]).includes(area.domain)) {
      out.push({
        rule: 'QG-23',
        detail: `${path}: apps/web/src/domains/${area.domain} is not a V1 domain folder (ADR-022)`,
      });
    }
  }
  for (const i of imports(tree)) {
    const from = areaOf(i.from);
    const model = from.kind === 'domain' && from.sub === 'model';
    if (i.external !== null) {
      const key = model ? 'model' : from.kind;
      const allowed = PACKAGES[key];
      if (allowed && !allowed.test(i.external) && !(from.kind === 'platform' && from.sub === 'backend')) {
        out.push({ rule: model ? 'EN-4' : 'layer', detail: `${describe(i)}: package not allowed in ${key}` });
      }
      continue;
    }
    const target = i.target ?? '';
    if (target.endsWith('.css')) continue;
    if (!(target in tree)) {
      out.push({ rule: 'resolve', detail: `${describe(i)}: does not resolve to a source file` });
      continue;
    }
    const to = areaOf(target);
    if (to.kind === 'app' && from.kind !== 'app' && from.kind !== 'main') {
      out.push({
        rule: 'layer',
        detail: `${describe(i)}: only apps/web/src/main.tsx and apps/web/src/app import apps/web/src/app`,
      });
    }
    if (from.kind === 'shared' && to.kind !== 'shared')
      out.push({ rule: 'layer', detail: `${describe(i)}: apps/web/src/shared imports only apps/web/src/shared` });
    if (from.kind === 'platform' && to.kind !== 'platform' && to.kind !== 'shared') {
      out.push({
        rule: 'layer',
        detail: `${describe(i)}: apps/web/src/platform imports only apps/web/src/platform and apps/web/src/shared`,
      });
    }
    if (
      from.kind === 'ui-kit' &&
      !(to.kind === 'ui-kit' || to.kind === 'shared' || (to.kind === 'platform' && to.sub === 'i18n'))
    ) {
      out.push({
        rule: 'layer',
        detail: `${describe(i)}: apps/web/src/ui-kit imports only apps/web/src/ui-kit, apps/web/src/shared and apps/web/src/platform/i18n (RV2-022)`,
      });
    }
    if (from.kind === 'domain' && to.kind === 'domain' && to.domain !== from.domain) {
      if (!(matrix[from.domain] ?? []).includes(to.domain)) {
        out.push({
          rule: 'EN-1/EN-2',
          detail: `${describe(i)}: ${from.domain} → ${to.domain} is not a V1 TypeScript edge`,
        });
      }
    }
    if (to.kind === 'domain' && (from.kind !== 'domain' || from.domain !== to.domain) && !isIndex(target)) {
      out.push({ rule: 'EN-3', detail: `${describe(i)}: another area reaches ${to.domain} only through its index.ts` });
    }
    if (model) {
      const sameModel = to.kind === 'domain' && to.domain === from.domain && to.sub === 'model';
      const otherIndexType = to.kind === 'domain' && to.domain !== from.domain && isIndex(target) && i.typeOnly;
      if (!sameModel && !KERNEL.includes(target) && !otherIndexType) {
        out.push({
          rule: 'EN-4',
          detail: `${describe(i)}: model files import only the kernel and other domains' index types`,
        });
      }
    }
  }
  return out;
}

/** EN-6: no import cycle between files, and the matrix itself is acyclic. */
export function checkCycles(tree: SourceTree, matrix: Record<string, readonly string[]> = MATRIX): Violation[] {
  const fileEdges = imports(tree)
    .filter((i) => i.target && i.target in tree)
    .map((i) => [i.from, i.target ?? ''] as const);
  const matrixEdges = Object.entries(matrix).flatMap(([a, bs]) => bs.map((b) => [a, b] as const));
  return [
    ...cycles(fileEdges).map((c) => ({ rule: 'EN-6', detail: `file cycle: ${c.join(' ↔ ')}` })),
    ...cycles(matrixEdges).map((c) => ({ rule: 'EN-6', detail: `matrix cycle: ${c.join(' ↔ ')}` })),
  ];
}

/** EN-5: network APIs and the backend SDK only under apps/web/src/platform/backend. */
export function checkNetwork(tree: SourceTree, door = NETWORK_DOOR, rule = 'EN-5'): Violation[] {
  const inDoor = (path: string) => (door.endsWith('/') ? path.startsWith(door) : path === door);
  const out: Violation[] = [];
  for (const [path, text] of Object.entries(tree)) {
    if (inDoor(path) || path.endsWith('.css')) continue;
    const code = text
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')
      .replace(/\s\/\/.*$/gm, '');
    code.split('\n').forEach((line, n) => {
      if (NETWORK_APIS.test(line)) out.push({ rule, detail: `${path}:${n + 1}: network API outside ${door}` });
    });
  }
  for (const i of imports(tree)) {
    if (i.external && BACKEND_SDK.test(i.external) && !inDoor(i.from)) {
      out.push({ rule, detail: `${describe(i)}: the backend SDK is imported only under ${door}` });
    }
  }
  return out;
}

/** EN-7: parse domains.md: the V1 TypeScript edges table and the Domain table's Allowed dependencies column. */
export function docsMatrix(doc: string): { v1: Record<string, string[]>; domainEdges: Record<string, string[]> } {
  const names = [
    'identity',
    'measurement',
    'consent',
    'food',
    'strength',
    'coaching',
    'transfer',
    'discovery',
    'commerce',
  ];
  const words = (cell: string) => names.filter((n) => new RegExp(`\\b${n}\\b`).test(cell));
  const table = (heading: string) => {
    const start = doc.indexOf(heading);
    const rest = doc.slice(start);
    const end = rest.slice(heading.length).search(/\n#{2,3} /);
    return start < 0 ? '' : rest.slice(0, end < 0 ? undefined : end + heading.length);
  };
  const lines = (text: string) =>
    text
      .split('\n')
      .filter((l) => l.startsWith('| ') && !/^\|\s*-/.test(l))
      .map((l) => l.split('|').map((c) => c.trim()));

  const v1: Record<string, string[]> = {};
  for (const [, from = '', to = ''] of lines(table('### V1 TypeScript edges')).slice(1)) {
    if (from.includes('apps/web/src/app')) continue;
    for (const domain of words(from)) v1[domain] = /no other domain/.test(to) ? [] : words(to);
  }
  const [header = [], ...body] = lines(table('## Domain table'));
  const allowedColumn = header.indexOf('Allowed dependencies');
  const domainEdges: Record<string, string[]> = {};
  for (const cells of body) {
    const domain = words((cells[1] ?? '').split(/[ (]/)[0] ?? '')[0];
    const allowed = cells[allowedColumn] ?? '';
    if (domain) domainEdges[domain] = allowed === 'none' ? [] : words(allowed);
  }
  return { v1, domainEdges };
}

export function checkDocs(doc: string, matrix: Record<string, readonly string[]> = MATRIX): Violation[] {
  const { v1, domainEdges } = docsMatrix(doc);
  const out: Violation[] = [];
  const keys = new Set([...Object.keys(v1), ...Object.keys(matrix)]);
  for (const key of keys) {
    const docs = [...(v1[key] ?? ['(missing)'])].sort().join(', ');
    const code = [...(matrix[key] ?? ['(missing)'])].sort().join(', ');
    if (docs !== code)
      out.push({ rule: 'EN-7', detail: `${key}: domains.md V1 edges [${docs}] ≠ code matrix [${code}]` });
  }
  for (const [from, tos] of Object.entries(matrix)) {
    for (const to of tos) {
      if (!(domainEdges[from] ?? []).includes(to))
        out.push({ rule: 'EN-7', detail: `${from} → ${to} is not a domain edge in domains.md` });
    }
  }
  if (Object.keys(domainEdges).length !== 9)
    out.push({ rule: 'EN-7', detail: `domain table: ${Object.keys(domainEdges).length} domains parsed, 9 expected` });
  return out;
}
