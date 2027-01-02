// The architecture rules EN-1..EN-7 (domains.md › Enforcement; ADR-022 and its FLOW 09 revision) as pure functions
// over a source tree, so the tests can prove each rule on synthetic violations as well as on the real tree. Since
// Task 704 (ADR-032) the tree is apps/web/src plus every packages/*/src (`readWorkspaceTree`), and `@reps/*` specifiers
// resolve to the package files their `exports` name. Since Task 704b a domain is the package `@reps/domain-<d>`
// (`model/`, `data/`) plus its screens in apps/web/src/domains/<d>/ui; both are the same domain here.
import { cycles, imports, specifiers, stripComments, type Import, type Manifest, type SourceTree } from './source.ts';

/**
 * Domains with a src folder in V1 (measurement since Task 115, social since Task 402 and discovery since Task 498, with
 * no edge; commerce is deferred).
 */
export const SRC_DOMAINS = [
  'identity',
  'measurement',
  'consent',
  'food',
  'strength',
  'coaching',
  'transfer',
  'social',
  'health',
  'discovery',
  'body',
  'community',
] as const;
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
  social: [],
  health: [],
  discovery: [],
  body: [],
  community: [],
};

/** EN-4: the only kernel files a model file may import (ADR-022 revision RV2-022; the kernel is `@reps/shared`). */
export const KERNEL = ['result', 'errors', 'ids', 'time', 'decimal'].map((n) => `packages/shared/src/${n}.ts`);

/** EN-5: network APIs and the backend SDK; allowed only in `@reps/backend` (Task 704). */
export const NETWORK_DOOR = 'packages/backend/src/';

/**
 * The platform-neutral packages and the packages each may import (ADR-032, Task 704); a package imports no domain, no
 * app, no UI kit and no browser global (the last half is the lint rule NO_DOM in eslint.config.js).
 */
export const PACKAGE_EDGES: Record<string, readonly string[]> = {
  shared: [],
  i18n: ['shared'],
  device: ['shared'],
  backend: ['shared', 'device'],
  // Task 705: the design tokens (pure data and types) and the React Native kit built from them.
  tokens: [],
  'ui-native': ['tokens'],
  // ADR-041: app-level helpers both apps need. It also imports domain package roots (EN-3), and `backend` types by
  // `import type` only (both decided in checkBoundaries).
  'app-core': ['shared', 'i18n'],
};
/** The external packages a non-domain package may import besides its @reps edges (default: none). */
export const PACKAGE_EXTERNALS: Record<string, RegExp> = {
  // react-native-svg draws the kit's icons, ring and glow (owner decision 2026-12-25, Task 919).
  'ui-native': /^(?:react|react-native|react-native-safe-area-context|react-native-svg)$/,
};
/**
 * The mobile app (apps/mobile/src and apps/mobile/app, Task 705): which `@reps` packages it imports. Only its
 * `src/platform` folder may import the backend door and the device port (EN-5); apps/web never imports the mobile app.
 */
export const MOBILE_PACKAGES = ['shared', 'i18n', 'tokens', 'ui-native', 'app-core'];
export const MOBILE_PLATFORM_PACKAGES = ['backend', 'device'];
/** The non-domain packages a domain package may use (ADR-032, Task 704b). */
export const DOMAIN_PACKAGE_USES = ['shared', 'backend', 'device'];
export const NETWORK_APIS =
  /(?<!['"`\w-])fetch(?![\w'"`-]|\s*:)|\b(?:XMLHttpRequest|WebSocket|EventSource)\b|\bsendBeacon\b|\b(?:downloadAsync|downloadFileAsync|uploadAsync|createUploadTask|createDownloadTask|createDownloadResumable)\b/;
export const BACKEND_SDK = /^@supabase\//;

/** Packages each area may import (UI areas: react; tooling-free kernel and model: none). */
const PACKAGES: Record<string, RegExp> = {
  package: /^$/,
  // The one external of the web platform: the FIT decoder of Task 275 (PT-527 names `fit-file-parser`, now 7.1.0; F-126).
  // The library code reader of platform/camera (Task 253; owner answer to Question 782).
  platform: /^(?:fit-file-parser|barcode-detector|zxing-wasm)$/,
  'ui-kit': /^react(?:-dom)?$/,
  // dnd-kit: drag in the dashboard's edit mode (Task 760, ADR-033; owner decision 2026-12-26).
  app: /^(?:react|react-dom|@dnd-kit\/(?:core|sortable|utilities))$/,
  main: /^react(?:-dom)?$/,
  domain: /^react(?:-dom)?$/,
  // The mobile app: React, React Native and the Expo and storage libraries of its package.json, and the native date
  // picker the owner approved in Question 763 (2026-12-17).
  // @shopify/react-native-skia draws the sign-in barbell (Task 1074; standing approval of 2026-12-26).
  // react-native-view-shot captures a screen's picture on the device (owner decision 2026-12-23, Tasks 897, 909).
  mobile:
    /^(?:react|react-native|react-native-safe-area-context|react-native-screens|react-native-sortables|react-native-gesture-handler|react-native-reanimated|react-native-worklets|react-native-svg|expo|expo-(?:blur|camera|constants|crypto|dev-client|document-picker|file-system|font|haptics|image-manipulator|image-picker|keep-awake|linking|network|notifications|print|router|secure-store|sharing|splash-screen|status-bar|video)|@react-native-async-storage\/async-storage|@react-native-community\/datetimepicker|@shopify\/react-native-skia|react-native-view-shot)$/,
  model: /^$/,
  'domain-package': /^$/,
};

export type Area =
  | { kind: 'main' | 'app' | 'ui-kit' | 'other' }
  | { kind: 'mobile'; platform: boolean }
  | { kind: 'package'; name: string }
  | { kind: 'platform'; sub: string }
  | { kind: 'domain'; domain: string; sub: string; pkg?: true };

export function areaOf(path: string): Area {
  // A domain package (Task 704b): packages/domain-<d>/src/{index.ts, model/, data/}; sub is the folder, '' for the index.
  const domainPkg = /^packages\/domain-([^/]+)\/src\/(?:([^/]+)\/)?/.exec(path);
  if (domainPkg) {
    const folder = domainPkg[2] ?? '';
    return { kind: 'domain', domain: domainPkg[1] ?? '', sub: folder, pkg: true };
  }
  const pkg = /^packages\/([^/]+)\/src\//.exec(path);
  if (pkg) return { kind: 'package', name: pkg[1] ?? '' };
  // The mobile app (Task 705): apps/mobile/{app,src}; `platform` is its src/platform folder, the native set-up.
  if (path.startsWith('apps/mobile/'))
    return { kind: 'mobile', platform: path.startsWith('apps/mobile/src/platform/') };
  // Below apps/web, a source path reads src/<area>/...; parts[1] is the area.
  const parts = path.replace(/^apps\/web\//, '').split('/');
  if (path === 'apps/web/src/main.tsx') return { kind: 'main' };
  if (parts[1] === 'app') return { kind: 'app' };
  if (parts[1] === 'ui-kit') return { kind: 'ui-kit' };
  if (parts[1] === 'platform')
    return { kind: 'platform', sub: parts.length > 3 ? (parts[2] ?? '') : (parts[2] ?? '').replace(/\.tsx?$/, '') };
  if (parts[1] === 'domains')
    return { kind: 'domain', domain: parts[2] ?? '', sub: parts.length > 4 ? (parts[3] ?? '') : '' };
  return { kind: 'other' };
}

/** A domain's public entry: the package root (`@reps/domain-<d>`) or the web composition (EN-3). */
const isIndex = (path: string) =>
  /^apps\/web\/src\/domains\/[^/]+\/(?:index\.tsx?|widgets\.ts)$/.test(path) ||
  /^packages\/domain-[^/]+\/src\/index\.ts$/.test(path);
const describe = (i: Import) => `${i.from} imports '${i.specifier}'`;

export type Violation = { rule: string; detail: string };

/** The domain of a file in one of the mobile app's domain folders (apps/mobile/src/features/<domain>/), else null. */
const mobileDomainOf = (path: string): string | null => {
  const folder = /^apps\/mobile\/src\/features\/([^/]+)\//.exec(path)?.[1];
  return folder !== undefined && (SRC_DOMAINS as readonly string[]).includes(folder) ? folder : null;
};

/**
 * The domains a mobile domain folder reaches through the files of apps/mobile/src/features that are in no domain folder
 * (shared files and composing folders), however many steps away. src/platform and src/session are app-wide services and
 * are not followed.
 */
function mobileReach(start: string, all: readonly Import[]): string[] {
  const shared = (path: string) => path.startsWith('apps/mobile/src/features/') && mobileDomainOf(path) === null;
  const reached = new Set<string>();
  const seen = new Set<string>();
  const queue = shared(start) ? [start] : [];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    for (const i of all) {
      if (i.from !== file || i.target === null) continue;
      const to = areaOf(i.target);
      const domain = to.kind === 'domain' ? to.domain : mobileDomainOf(i.target);
      if (domain) reached.add(domain);
      else if (shared(i.target)) queue.push(i.target);
    }
  }
  return [...reached];
}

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
        detail: `${path}: ${area.pkg ? `packages/domain-${area.domain}` : `apps/web/src/domains/${area.domain}`} is not a V1 domain (ADR-022)`,
      });
    }
    if (area.kind === 'domain' && area.pkg && !['', 'model', 'data'].includes(area.sub)) {
      out.push({
        rule: 'layer',
        detail: `${path}: a domain package holds only model/ and data/, never ${area.sub}/ (ADR-032)`,
      });
    }
  }
  const all = imports(tree);
  for (const i of all) {
    const from = areaOf(i.from);
    const model = from.kind === 'domain' && from.sub === 'model';
    if (i.external !== null) {
      const key = model ? 'model' : from.kind === 'domain' && from.pkg ? 'domain-package' : from.kind;
      const allowed = from.kind === 'package' ? (PACKAGE_EXTERNALS[from.name] ?? PACKAGES.package) : PACKAGES[key];
      // The backend door is the one package that imports the backend SDK (EN-5); no other package imports anything.
      const door = from.kind === 'package' && from.name === 'backend' && BACKEND_SDK.test(i.external);
      if (allowed && !allowed.test(i.external) && !door) {
        out.push({ rule: model ? 'EN-4' : 'layer', detail: `${describe(i)}: package not allowed in ${key}` });
      }
      continue;
    }
    const target = i.target ?? '';
    // Styles and images are assets, not modules: no boundary applies to them.
    if (/\.(?:css|jpg|mp4|png)$/.test(target)) continue;
    // EN-4 is decided from the specifier and the target path, before the tree is asked whether the file exists, so a
    // model file's forbidden import is reported as EN-4 whether or not the target is part of the tree being checked.
    if (model) {
      const to = areaOf(target);
      const sameModel =
        to.kind === 'domain' && to.domain === (from.kind === 'domain' ? from.domain : '') && to.sub === 'model';
      const otherIndexType =
        to.kind === 'domain' && from.kind === 'domain' && to.domain !== from.domain && isIndex(target) && i.typeOnly;
      if (!sameModel && !KERNEL.includes(target) && !otherIndexType) {
        out.push({
          rule: 'EN-4',
          detail: `${describe(i)}: model files import only the kernel and other domains' index types`,
        });
        if (!(target in tree)) continue;
      }
    }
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
    if (to.kind === 'mobile' && from.kind !== 'mobile') {
      out.push({ rule: 'layer', detail: `${describe(i)}: only apps/mobile imports apps/mobile (Task 705)` });
    }
    if (from.kind === 'mobile') {
      const ok =
        to.kind === 'mobile' ||
        (to.kind === 'package' &&
          (MOBILE_PACKAGES.includes(to.name) || (from.platform && MOBILE_PLATFORM_PACKAGES.includes(to.name)))) ||
        (to.kind === 'domain' && to.pkg === true);
      if (!ok) {
        out.push({
          rule: 'layer',
          detail: `${describe(i)}: apps/mobile imports its own files, ${MOBILE_PACKAGES.map((n) => `@reps/${n}`).join(', ')}, and from src/platform only ${MOBILE_PLATFORM_PACKAGES.map((n) => `@reps/${n}`).join(', ')} (EN-5, Task 705)`,
        });
      }
    }
    if (from.kind === 'package') {
      const core = from.name === 'app-core';
      const ok =
        (to.kind === 'package' &&
          (to.name === from.name ||
            (PACKAGE_EDGES[from.name] ?? []).includes(to.name) ||
            (core && to.name === 'backend' && i.typeOnly))) ||
        (core && to.kind === 'domain' && to.pkg === true);
      if (!ok) {
        out.push({
          rule: 'layer',
          detail: `${describe(i)}: @reps/${from.name} imports only itself and ${(PACKAGE_EDGES[from.name] ?? []).map((n) => `@reps/${n}`).join(', ') || 'no other package'} (ADR-032)`,
        });
      }
    }
    if (from.kind === 'domain' && from.pkg) {
      // A domain package imports the kernel, the device port, the backend door and other domain packages (the matrix).
      const ok =
        (to.kind === 'package' && DOMAIN_PACKAGE_USES.includes(to.name)) || (to.kind === 'domain' && to.pkg === true);
      if (!ok) {
        out.push({
          rule: 'layer',
          detail: `${describe(i)}: a domain package imports only ${DOMAIN_PACKAGE_USES.map((n) => `@reps/${n}`).join(', ')} and its matrix edges (ADR-032)`,
        });
      }
    }
    if (from.kind === 'platform' && to.kind !== 'platform' && to.kind !== 'package') {
      out.push({
        rule: 'layer',
        detail: `${describe(i)}: apps/web/src/platform imports only apps/web/src/platform and the packages`,
      });
    }
    if (
      from.kind === 'ui-kit' &&
      !(to.kind === 'ui-kit' || (to.kind === 'package' && (to.name === 'shared' || to.name === 'i18n')))
    ) {
      out.push({
        rule: 'layer',
        detail: `${describe(i)}: apps/web/src/ui-kit imports only apps/web/src/ui-kit, @reps/shared and @reps/i18n (RV2-022)`,
      });
    }
    // The mobile app's domain folders follow the same matrix; its other folders compose several domains.
    const folder = mobileDomainOf(i.from);
    const reached = to.kind === 'domain' ? to.domain : mobileDomainOf(target);
    if (folder && reached && reached !== folder && !(matrix[folder] ?? []).includes(reached)) {
      out.push({ rule: 'EN-1/EN-2', detail: `${describe(i)}: ${folder} → ${reached} is not a V1 TypeScript edge` });
    }
    if (folder) {
      for (const via of mobileReach(target, all)) {
        if (via === folder || (matrix[folder] ?? []).includes(via)) continue;
        out.push({ rule: 'EN-1/EN-2', detail: `${describe(i)}: ${folder} → ${via} through shared mobile files` });
      }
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
      out.push({
        rule: 'EN-3',
        detail: `${describe(i)}: another area reaches ${to.domain} only through its index.ts or widgets.ts`,
      });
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

/** EN-5: network APIs and the backend SDK only in `@reps/backend` (packages/backend/src). */
export function checkNetwork(tree: SourceTree, door = NETWORK_DOOR, rule = 'EN-5'): Violation[] {
  const inDoor = (path: string) => (door.endsWith('/') ? path.startsWith(door) : path === door);
  const out: Violation[] = [];
  for (const [path, text] of Object.entries(tree)) {
    if (inDoor(path) || path.endsWith('.css')) continue;
    const code = stripComments(path, text);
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

/**
 * EN-7: parse domains.md: the V1 TypeScript edges table and the Domain table's Allowed dependencies column.
 * `badRows` names the Domain table rows whose cell count differs from the header's (a lost separator merges cells).
 */
export function docsMatrix(doc: string): {
  v1: Record<string, string[]>;
  domainEdges: Record<string, string[]>;
  badRows: string[];
} {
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
    'social',
    'health',
    'body',
    'community',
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
  const badRows: string[] = [];
  for (const cells of body) {
    if (cells.length !== header.length) badRows.push((cells[1] ?? '').split(/[ (]/)[0] ?? '');
    const domain = words((cells[1] ?? '').split(/[ (]/)[0] ?? '')[0];
    const allowed = cells[allowedColumn] ?? '';
    if (domain) domainEdges[domain] = allowed === 'none' ? [] : words(allowed);
  }
  return { v1, domainEdges, badRows };
}

export function checkDocs(doc: string, matrix: Record<string, readonly string[]> = MATRIX): Violation[] {
  const { v1, domainEdges, badRows } = docsMatrix(doc);
  const out: Violation[] = badRows.map((row) => ({
    rule: 'EN-7',
    detail: `domain table: the ${row} row does not have the header's cell count`,
  }));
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
  if (Object.keys(domainEdges).length !== 13)
    out.push({ rule: 'EN-7', detail: `domain table: ${Object.keys(domainEdges).length} domains parsed, 13 expected` });
  return out;
}

/**
 * ADR-032, Task 704b: the package graph IS the domain matrix. Each `@reps/domain-<d>` declares exactly the matrix's
 * domain packages as dependencies, only workspace packages besides, the three exports (`.`, `./model`, `./data`), and
 * is a dependency of apps/web and of the root; every `@reps/domain-<x>` it imports in source is one it declares.
 * `manifests` maps a repository-relative package.json path to its parsed content.
 */
export function checkPackageGraph(
  manifests: Record<string, Manifest>,
  tree: SourceTree,
  matrix: Record<string, readonly string[]> = MATRIX,
): Violation[] {
  const out: Violation[] = [];
  const edge = (detail: string) => out.push({ rule: 'EN-1/EN-2', detail });
  for (const [domain, edges] of Object.entries(matrix)) {
    const path = `packages/domain-${domain}/package.json`;
    const m = manifests[path];
    if (!m) {
      edge(`${path}: missing`);
      continue;
    }
    const deps = m.dependencies ?? {};
    const declared = Object.keys(deps)
      .filter((n) => n.startsWith('@reps/domain-'))
      .map((n) => n.slice('@reps/domain-'.length))
      .sort();
    if (declared.join(',') !== [...edges].sort().join(',')) {
      edge(`${path}: domain dependencies [${declared.join(', ')}] ≠ matrix [${[...edges].sort().join(', ')}]`);
    }
    for (const [name, range] of Object.entries(deps)) {
      const allowed = name.startsWith('@reps/domain-') || DOMAIN_PACKAGE_USES.some((n) => name === `@reps/${n}`);
      if (!allowed || range !== 'workspace:*')
        out.push({
          rule: 'layer',
          detail: `${path}: dependency ${name}@${range} is not a workspace domain-package use`,
        });
    }
    if (m.devDependencies && Object.keys(m.devDependencies).length > 0)
      out.push({ rule: 'layer', detail: `${path}: no devDependencies (ADR-004 exact pins, source-only package)` });
    const keys = Object.keys(m.exports ?? {})
      .sort()
      .join(',');
    if (keys !== '.,./data,./model')
      out.push({ rule: 'layer', detail: `${path}: exports must be ".", "./model" and "./data", found [${keys}]` });
    const prefix = `packages/domain-${domain}/src/`;
    for (const i of imports(tree)) {
      const to = /^@reps\/domain-([^/]+)/.exec(i.specifier)?.[1];
      if (i.from.startsWith(prefix) && to && to !== domain && !(`@reps/domain-${to}` in deps))
        edge(`${describe(i)}: @reps/domain-${to} is not declared in ${path}`);
    }
    for (const consumer of ['apps/web/package.json', 'package.json']) {
      const c = manifests[consumer];
      const all = { ...c?.dependencies, ...c?.devDependencies };
      if (all[`@reps/domain-${domain}`] !== 'workspace:*')
        out.push({ rule: 'layer', detail: `${consumer}: @reps/domain-${domain} must be a workspace:* dependency` });
    }
  }
  return out;
}

/**
 * Task 717: declared = imported. For every workspace package and app, each `@reps/*` package its source imports is a
 * `workspace:*` entry in its own package.json `dependencies`, and each `@reps/*` entry is imported by that source. The
 * source is the package's `src` (and the Expo Router `app` folder); tests are not read. The root manifest is skipped.
 * Messages are `file:line`.
 */
export const UNUSED_DECLARATION_OK: Record<string, string> = {
  // key `<package.json path>:<@reps/name>` → the reason it may be declared without an import in `src` or `app`. A
  // domain package's `@reps/domain-*` matrix edges are exempt in code below (checkPackageGraph requires them, EN-7).
  'apps/mobile/package.json:@reps/tokens':
    'config-only: apps/mobile/app.config.ts (outside src and app) imports @reps/tokens/tokens.json, and the EAS post-install script runs the tokens package check',
};

export function checkDeclaredImports(manifests: Record<string, Manifest>, tree: SourceTree): Violation[] {
  const out: Violation[] = [];
  for (const [path, m] of Object.entries(manifests)) {
    if (path === 'package.json') continue;
    const dir = path.slice(0, -'/package.json'.length);
    const files = Object.keys(tree).filter((f) => f.startsWith(`${dir}/src/`) || f.startsWith(`${dir}/app/`));
    const deps = m.dependencies ?? {};
    const used = new Set<string>();
    for (const file of files.sort()) {
      const lines = (tree[file] ?? '').split('\n');
      for (const { specifier } of specifiers(tree[file] ?? '', file)) {
        const name = /^(@reps\/[^/]+)/.exec(specifier)?.[1];
        if (!name) continue;
        used.add(name);
        if (name === m.name) continue;
        if (deps[name] !== 'workspace:*') {
          const line = lines.findIndex((l) => l.includes(`'${specifier}'`) || l.includes(`"${specifier}"`)) + 1;
          out.push({
            rule: 'EN-1/EN-2',
            detail: `${file}:${line}: imports '${specifier}' but ${path} does not declare ${name} as a workspace:* dependency`,
          });
        }
      }
    }
    const isDomain = dir.startsWith('packages/domain-');
    for (const name of Object.keys(deps).filter((n) => n.startsWith('@reps/'))) {
      if (used.has(name) || UNUSED_DECLARATION_OK[`${path}:${name}`]) continue;
      if (isDomain && name.startsWith('@reps/domain-')) continue;
      out.push({ rule: 'EN-1/EN-2', detail: `${path}: declares ${name} but no source under ${dir}/ imports it` });
    }
  }
  return out;
}
