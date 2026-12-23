// Task 890: every class name the web app puts on an element has a rule in a style sheet of apps/web/src or
// packages/tokens. The names are read with the TypeScript compiler, not a text search, so template and conditional class
// names count too: a hole such as `btn--${variant}` expands to every value its type allows. A class expression the
// reader cannot expand fails the first test instead of being skipped; DYNAMIC lists the few that are proven elsewhere.
// Rules for print only, and empty rules, do not count: they leave the class unstyled on screen.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { beforeAll, describe, expect, test } from 'vitest';

const SRC = resolve('apps/web/src');

/** Class expressions with no names of their own, as `file: expression`, each with the reason it hides nothing. */
const DYNAMIC: Record<string, string> = {
  'app/RouteErrorBoundary.tsx: this.props.className':
    'passes on its className prop; every caller sets it as a JSX className, which is read at the call site',
};

const filesUnder = (dir: string, end: RegExp): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => end.test(f) && !f.includes('node_modules'))
    .map((f) => join(dir, f));

/** Every class named by a selector with at least one declaration outside `@media print`. */
export function styledClasses(css: string): Set<string> {
  const found = new Set<string>();
  const read = (text: string): void => {
    let at = 0;
    while (at < text.length) {
      const open = text.indexOf('{', at);
      if (open < 0) return;
      const prelude = text.slice(Math.max(at, text.lastIndexOf(';', open) + 1), open).trim();
      let depth = 1;
      let end = open + 1;
      for (; end < text.length && depth > 0; end += 1) depth += text[end] === '{' ? 1 : text[end] === '}' ? -1 : 0;
      const body = text.slice(open + 1, end - 1);
      if (prelude.startsWith('@')) {
        if (!/^@media\s+print\b/.test(prelude)) read(body);
      } else if (body.trim() !== '') {
        for (const m of prelude.matchAll(/\.([a-zA-Z_][\w-]*)/g)) found.add(m[1] ?? '');
      }
      at = end;
    }
  };
  read(css.replace(/\/\*[\s\S]*?\*\//g, ''));
  return found;
}

type Used = { names: Map<string, Set<string>>; unread: string[] };

/** The class names of every `className` attribute and property under apps/web/src, with the files that use them. */
function usedClasses(): Used {
  const files = filesUnder(SRC, /\.tsx?$/);
  const config = ts.readConfigFile('apps/web/tsconfig.json', (f) => ts.sys.readFile(f));
  const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, resolve('apps/web'));
  const program = ts.createProgram(files, options);
  const checker = program.getTypeChecker();
  const names = new Map<string, Set<string>>();
  const unread: string[] = [];

  /** The strings a type allows, or null when it allows any string. No value (undefined, null, false) is ''. */
  const ofType = (type: ts.Type): string[] | null => {
    const all = (type.isUnion() ? type.types : [type]).map((part) => {
      if (part.isStringLiteral() || part.isNumberLiteral()) return String(part.value);
      const empty = ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.BooleanLiteral;
      return part.flags & empty ? '' : null;
    });
    return all.some((v) => v === null) ? null : (all as string[]);
  };
  const cross = (left: string[] | null, right: string[] | null): string[] | null =>
    left && right ? left.flatMap((l) => right.map((r) => l + r)) : null;
  const either = (left: string[] | null, right: string[] | null): string[] | null =>
    left && right ? [...left, ...right] : null;

  /** Every value an expression can take, or null when that cannot be read from the code. */
  const values = (node: ts.Expression): string[] | null => {
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) return values(node.expression);
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isConditionalExpression(node)) return either(values(node.whenTrue), values(node.whenFalse));
    if (ts.isTemplateExpression(node))
      return node.templateSpans.reduce<string[] | null>(
        (head, span) => cross(cross(head, values(span.expression)), [span.literal.text]),
        [node.head.text],
      );
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      if (op === ts.SyntaxKind.PlusToken) return cross(values(node.left), values(node.right));
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) return either([''], values(node.right));
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken)
        return either(values(node.left), values(node.right));
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const { name, expression } = node.expression;
      if (name.text === 'filter' || name.text === 'join') return values(expression);
    }
    // The items of a joined list are names of their own, so a list has the values of all its items.
    if (ts.isArrayLiteralExpression(node))
      return node.elements.map(values).reduce<string[] | null>((all, item) => either(all, item), []);
    if (ts.isIdentifier(node)) {
      const declared = checker.getSymbolAtLocation(node)?.valueDeclaration;
      if (declared && ts.isVariableDeclaration(declared) && declared.initializer) {
        const read = values(declared.initializer);
        if (read) return read;
      }
    }
    return ofType(checker.getTypeAtLocation(node));
  };

  for (const file of files) {
    const source = program.getSourceFile(file);
    if (!source) throw new Error(`not in the program: ${file}`);
    const where = relative(SRC, file).split('\\').join('/');
    const collect = (expression: ts.Expression): void => {
      const read = values(expression);
      if (!read) {
        const text = expression.getText(source);
        // `this.props.className ?? 'screen'`: the part that can be read still counts.
        if (ts.isBinaryExpression(expression)) for (const v of values(expression.right) ?? []) add(v);
        const key = `${where}: ${ts.isBinaryExpression(expression) ? expression.left.getText(source) : text}`;
        if (!(key in DYNAMIC)) unread.push(key);
        return;
      }
      for (const v of read) add(v);
    };
    const add = (value: string): void => {
      for (const name of value.split(/\s+/).filter(Boolean)) names.set(name, (names.get(name) ?? new Set()).add(where));
    };
    const visit = (node: ts.Node): void => {
      if (ts.isJsxAttribute(node) && /^class(Name)?$/.test(node.name.getText(source))) {
        const init = node.initializer;
        if (init && ts.isStringLiteral(init)) collect(init);
        else if (init && ts.isJsxExpression(init) && init.expression) collect(init.expression);
      } else if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'className') collect(node.initializer);
      else if (ts.isShorthandPropertyAssignment(node) && node.name.text === 'className') collect(node.name);
      // Classes set outside JSX would escape this reader.
      else if (ts.isPropertyAccessExpression(node) && node.name.text === 'classList')
        unread.push(`${where}: ${node.getText(source)}`);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { names, unread };
}

/** `app`, `ui-kit` or the domain folder, e.g. `domains/food`. */
const folderOf = (file: string): string =>
  file
    .split('/')
    .slice(0, file.startsWith('domains/') ? 2 : 1)
    .join('/');

const FOLDERS = ['app', 'ui-kit', ...readdirSync(join(SRC, 'domains')).map((d) => `domains/${d}`)];

describe('Task 890 every class name has a style rule', () => {
  let used: Used;
  let styled: Set<string>;
  beforeAll(() => {
    used = usedClasses();
    const sheets = [...filesUnder(SRC, /\.css$/), ...filesUnder(resolve('packages/tokens/src'), /\.css$/)];
    styled = styledClasses(sheets.map((f) => readFileSync(f, 'utf8')).join('\n'));
  });

  test('the reader expands template, list and conditional class names and leaves none unread', () => {
    expect(used.unread).toEqual([]);
    for (const name of ['btn--danger', 'widget--L', 'choice--segmented', 'field__input--error', 'macro--fresh'])
      expect([...used.names.keys()]).toContain(name);
  });

  test('print-only and empty rules do not count as styled, nested and grouped selectors do', () => {
    const css = '@media print { .a { color: red } } .b {} @media (min-width: 1px) { .c, .d:has(.e) { color: red } }';
    expect([...styledClasses(css)].sort()).toEqual(['c', 'd', 'e']);
  });

  test('an at-rule after a rule with no semicolon is not read as a selector', () => {
    const css = '.x { color: red; } .a { color: red } @media (min-width: 1px) { .b { color: red } }';
    expect([...styledClasses(css)].sort()).toEqual(['a', 'b', 'x']);
  });

  test('every folder that uses a class is checked below', () => {
    const folders = new Set([...used.names.values()].flatMap((files) => [...files].map(folderOf)));
    expect([...folders].filter((f) => !FOLDERS.includes(f))).toEqual([]);
  });

  test.each(FOLDERS)('%s: no class without a rule', (folder) => {
    const missing = [...used.names]
      .filter(([name, files]) => !styled.has(name) && [...files].some((f) => folderOf(f) === folder))
      .map(([name]) => name)
      .sort();
    expect(missing, `${folder}: ${missing.length} classes without a CSS rule`).toEqual([]);
  });
});
