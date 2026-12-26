// Audit P3-17: comment markers inside strings, templates and regular expressions hide no import and no fetch(.
import { describe, expect, test } from 'vitest';
import { specifiers, stripComments } from './source.ts';

describe('P3-17 comment stripping', () => {
  test.each([
    ['a string', "const a = 'image/*';"],
    ['a template', 'const a = `image/*`;'],
    ['a regular expression', 'const a = /\\/*/;'],
  ])('a marker inside %s keeps the code after it', (_name, first) => {
    const text = `${first}\nimport { x } from './x.ts';\nfetch('/y'); /* end */`;
    expect(specifiers(text).map((s) => s.specifier)).toContain('./x.ts');
    expect(stripComments('a.ts', text)).toContain("fetch('/y')");
    expect(stripComments('a.ts', text)).not.toContain('end');
  });
});
