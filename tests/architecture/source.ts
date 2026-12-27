// Source-text import graph for the architecture checks (ADR-022; domains.md › Enforcement). The technique follows
// Furniture Builder's tests/core-boundary.test.ts: specifiers are read from the source text with regular expressions
// (comments blanked by the TypeScript parser first) and resolved without the bundler, so these checks keep failing even if eslint.config.js changes.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import ts from 'typescript';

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

/**
 * The workspace tree with its comments already blanked. Parsing every file takes over a second, several on a loaded
 * machine, so a test file calls this at module level, outside the per-test time limit.
 */
export function preparedWorkspaceTree(): SourceTree {
  const tree = readWorkspaceTree();
  imports(tree);
  return tree;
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

const stripped = new Map<string, string>();

/**
 * The text with every comment blanked (newlines kept, so line numbers hold). Comments are found by the TypeScript
 * parser, so `'image/*'` or `'//'` inside a string, template or regular expression is not one.
 */
export function stripComments(path: string, text: string): string {
  const key = `${path}\0${text}`;
  const known = stripped.get(key);
  if (known !== undefined) return known;
  const ranges: ts.CommentRange[] = [];
  const jsxText: Array<[number, number]> = [];
  if (path.endsWith('.css')) {
    for (const m of text.matchAll(/\/\*[\s\S]*?\*\//g))
      ranges.push({ pos: m.index, end: m.index + m[0].length, kind: ts.SyntaxKind.MultiLineCommentTrivia });
  } else {
    const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node) => {
      if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return;
      if (ts.isJsxText(node)) {
        jsxText.push([node.pos, node.end]);
        return;
      }
      const children = node.getChildren(file);
      if (children.length) children.forEach(visit);
      else
        ranges.push(
          ...(ts.getLeadingCommentRanges(text, node.pos) ?? []),
          ...(ts.getTrailingCommentRanges(text, node.end) ?? []),
        );
    };
    visit(file);
  }
  const chars = text.split('');
  for (const { pos, end } of ranges) {
    // `//` at the start of JSX text is visible text, not a comment.
    if (jsxText.some(([from, to]) => pos >= from && pos < to)) continue;
    for (let i = pos; i < end; i += 1) if (chars[i] !== '\n') chars[i] = ' ';
  }
  const result = chars.join('');
  stripped.set(key, result);
  return result;
}

/** Every static, re-export, side-effect, dynamic and CSS @import specifier in a file. */
export function specifiers(text: string, path = 'snippet.ts'): Array<{ specifier: string; typeOnly: boolean }> {
  const found: Array<{ specifier: string; typeOnly: boolean }> = [];
  const code = stripComments(path, text);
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
 * A `@reps/<package>[/subpath]` specifier as the file the package's `exports` map names (source-only packages, no build
 * step); null when the package or the subpath is not exported.
 */
export function workspaceTarget(specifier: string): string | null {
  const [, name = '', ...rest] = /^@reps\/([^/]+)(?:\/(.*))?$/.exec(specifier) ?? [];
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
  if (specifier.startsWith('@reps/')) {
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
    specifiers(text, from).map(({ specifier, typeOnly }) => ({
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
