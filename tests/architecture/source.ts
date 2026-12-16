// Source-text import graph for the architecture checks (ADR-022; domains.md › Enforcement). The technique follows
// Furniture Builder's tests/core-boundary.test.ts: specifiers are read from the source text with regular expressions
// and resolved without the bundler, so these checks keep failing even if eslint.config.js changes.
import { readdirSync, readFileSync, statSync } from 'node:fs';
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

const SOURCE = /\.(?:ts|tsx|js|mjs|css)$/;

export function readTree(root = 'apps/web/src'): SourceTree {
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

export function resolve(
  tree: SourceTree,
  from: string,
  specifier: string,
): { target: string | null; external: string | null } {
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
