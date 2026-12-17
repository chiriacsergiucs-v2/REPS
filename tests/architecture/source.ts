// Source-text import graph for the architecture checks (ADR-022; domains.md › Enforcement). The technique follows
// Furniture Builder's tests/core-boundary.test.ts: specifiers are read from the source text with regular expressions
// and resolved without the bundler, so these checks keep failing even if eslint.config.js changes.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { posix } from 'node:path';

/** Repository-relative path → source text. */
export type SourceTree = Record<string, string>;

export type Import = {
  from: string;
  specifier: string;
  typeOnly: boolean;
  target: string | null;
  external: string | null;
};

/** The parts of a package.json the architecture checks read. */
export type Manifest = {
  name?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  exports?: Record<string, string>;
};

const SOURCE = /\.(?:ts|tsx|js|mjs|css)$/;

export function readTree(root = 'apps/web/src'): SourceTree {
  if (!existsSync(root)) return {};
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = `${dir}/${name}`;
      return statSync(path).isDirectory() ? walk(path) : [path];
    });
  return Object.fromEntries(
    walk(root)
      .filter((f) => SOURCE.test(f) && !f.endsWith('.d.ts'))
      .map((f) => [f, readFileSync(f, 'utf8')]),
  );
}

/**
 * The source folders EN-1..EN-7 read: the web app, the mobile app (`src` and the Expo Router `app` folder; Task 705) and
 * every workspace package's `src` (ADR-032, Task 704).
 */
export function workspaceRoots(): string[] {
  const packages = existsSync('packages')
    ? readdirSync('packages')
        .filter((name) => statSync(`packages/${name}`).isDirectory())
        .sort()
        .map((name) => `packages/${name}/src`)
    : [];
  return ['apps/web/src', 'apps/mobile/src', 'apps/mobile/app', ...packages];
}

/** The web app's, the mobile app's and every package's source as one tree, keyed by repository-relative path. */
export function readWorkspaceTree(): SourceTree {
  return Object.assign({}, ...workspaceRoots().map((root) => readTree(root)));
}

/** Every workspace package.json the architecture checks read: the root, apps/web, apps/mobile and each packages/*, keyed by path. */
export function readManifests(): Record<string, Manifest> {
  const paths = [
    'package.json',
    'apps/web/package.json',
    'apps/mobile/package.json',
    ...(existsSync('packages')
      ? readdirSync('packages')
          .sort()
          .map((name) => `packages/${name}/package.json`)
      : []),
  ].filter((p) => existsSync(p));
  return Object.fromEntries(paths.map((p) => [p, JSON.parse(readFileSync(p, 'utf8')) as Manifest]));
}

/** Every static, re-export, side-effect, dynamic and CSS @import specifier in a file. */
export function specifiers(text: string): Array<{ specifier: string; typeOnly: boolean }> {
  const found: Array<{ specifier: string; typeOnly: boolean }> = [];
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const m of code.matchAll(/\b(import|export)\s+(type\s+)?[^'";]*?\bfrom\s*['"]([^'"]+)['"]/g)) {
    found.push({ specifier: m[3] ?? '', typeOnly: Boolean(m[2]) });
  }
  // A side-effect import starts a statement; `'account.import': '…'` or `href('/cont/import')` is not one.
  for (const m of code.matchAll(/(?:^|[;{}])\s*import\s*['"]([^'"]+)['"]/gm))
    found.push({ specifier: m[1] ?? '', typeOnly: false });
  for (const m of code.matchAll(/\bimport\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/g))
    found.push({ specifier: m[1] ?? '', typeOnly: false });
  for (const m of code.matchAll(/@import\s+(?:url\()?['"]([^'"]+)['"]/g))
    found.push({ specifier: m[1] ?? '', typeOnly: false });
  return found;
}

const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.mjs', '/index.ts', '/index.tsx'];

/**
 * A `@ritm/<package>[/subpath]` specifier as the file the package's `exports` map names (source-only packages, no build
 * step); null when the package or the subpath is not exported.
 */
export function workspaceTarget(specifier: string): string | null {
  const [, name = '', ...rest] = /^@ritm\/([^/]+)(?:\/(.*))?$/.exec(specifier) ?? [];
  const path = `packages/${name}/package.json`;
  if (!name || !existsSync(path)) return null;
  const exports = (JSON.parse(readFileSync(path, 'utf8')) as { exports?: Record<string, string> }).exports ?? {};
  const subpath = rest[0] ? `./${rest[0]}` : '.';
  const exact = exports[subpath];
  const pattern = exports['./*'];
  const file = exact ?? (pattern && subpath !== '.' ? pattern.replace('*', subpath.slice(2)) : undefined);
  return file ? posix.normalize(`packages/${name}/${file}`) : null;
}

export function resolve(
  tree: SourceTree,
  from: string,
  specifier: string,
): { target: string | null; external: string | null } {
  if (specifier.startsWith('@ritm/')) {
    const target = workspaceTarget(specifier);
    if (target) return { target, external: null };
  }
  if (!specifier.startsWith('.') && !specifier.startsWith('/')) {
    const parts = specifier.split('/');
    return { target: null, external: specifier.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? '') };
  }
  const base = posix.normalize(posix.join(posix.dirname(from), specifier));
  const hit = EXTENSIONS.map((ext) => `${base}${ext}`).find((candidate) => candidate in tree);
  return { target: hit ?? base, external: null };
}

export function imports(tree: SourceTree): Import[] {
  return Object.entries(tree).flatMap(([from, text]) =>
    specifiers(text).map(({ specifier, typeOnly }) => ({
      from,
      specifier,
      typeOnly,
      ...resolve(tree, from, specifier),
    })),
  );
}

/** Strongly connected components with more than one file, or a file importing itself (EN-6). */
export function cycles(edges: ReadonlyArray<readonly [string, string]>): string[][] {
  const graph = new Map<string, string[]>();
  for (const [a, b] of edges) {
    graph.set(a, [...(graph.get(a) ?? []), b]);
    if (!graph.has(b)) graph.set(b, []);
  }
  let index = 0;
  const indexOf = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const result: string[][] = [];
  const visit = (v: string) => {
    indexOf.set(v, index);
    low.set(v, index);
    index += 1;
    stack.push(v);
    onStack.add(v);
    for (const w of graph.get(v) ?? []) {
      if (!indexOf.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v) ?? 0, low.get(w) ?? 0));
      } else if (onStack.has(w)) low.set(v, Math.min(low.get(v) ?? 0, indexOf.get(w) ?? 0));
    }
    if (low.get(v) === indexOf.get(v)) {
      const component: string[] = [];
      let w: string | undefined;
      do {
        w = stack.pop();
        if (w === undefined) break;
        onStack.delete(w);
        component.push(w);
      } while (w !== v);
      if (component.length > 1 || (graph.get(v) ?? []).includes(v)) result.push(component.sort());
    }
  };
  for (const v of graph.keys()) if (!indexOf.has(v)) visit(v);
  return result;
}
