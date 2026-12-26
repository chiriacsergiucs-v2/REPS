// Task 715 (D-729 catch-up for Task 705): packages/tokens/scripts/generate-native.mjs refuses a malformed tokens.json
// with a message naming the fault, the committed src/native.ts is the generator's output, and `--check` fails when the
// committed file is edited or missing.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { afterAll, describe, expect, test } from 'vitest';
import { readTokens, render } from '../../packages/tokens/scripts/generate-native.mjs';

const tokensFile = 'packages/tokens/tokens.json';
const nativeFile = 'packages/tokens/src/native.ts';
const committed = JSON.parse(readFileSync(tokensFile, 'utf8'));
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const mutated = (change: (json: Json) => void): Json => {
  const copy = structuredClone(committed) as Json;
  change(copy);
  return copy;
};
type Values = {
  colors: Record<string, Record<string, string>>;
  text: Record<string, unknown>;
  spacing: Record<string, number>;
  glassBlur: number;
};
const colourToken = (json: Json, name: string): Json => json.color.tokens.find((t: Json) => t.name === name);

describe('readTokens', () => {
  test('P: the committed tokens.json is read into six themes of colours, a type scale, spacing and radius', () => {
    const values = readTokens(committed) as unknown as Values;
    expect(Object.keys(values.colors).length).toBeGreaterThan(0);
    expect(values.colors.surface100).toEqual({
      'dark-glass': '#050507',
      'dark-solid': '#000000',
      'light-glass': '#eef0f5',
      'light-solid': '#f2f2f7',
      'dark-outline': '#050507',
      'light-outline': '#f7f7f9',
    });
    expect(values.text.display).toEqual({ fontSize: 34, lineHeight: 36, fontWeight: '800' });
    expect(values.glassBlur).toBe(22);
    expect(values.spacing.space1).toBe(4);
  });

  test('N: a missing theme value is refused, naming the colour and the theme', () => {
    const json = mutated((j) => delete colourToken(j, 'surface-100').value['dark-solid']);
    expect(() => readTokens(json)).toThrow('tokens.json: color surface-100 has no valid dark-solid value');
  });

  test.each(['#12345', '#1234567', 'red', '050507', '#05050G'])('N: the colour %s is not 6 or 8 hex digits', (bad) => {
    const json = mutated((j) => (colourToken(j, 'surface-100').value['dark-glass'] = bad));
    expect(() => readTokens(json)).toThrow(/color surface-100 has no valid dark-glass value/);
  });

  test('P: 8 hex digits (a colour with alpha) are accepted', () => {
    const json = mutated((j) => (colourToken(j, 'surface-100').value['dark-glass'] = '#05050780'));
    expect((readTokens(json) as unknown as Values).colors.surface100?.['dark-glass']).toBe('#05050780');
  });

  test('N: a length that is not px is refused, naming the token', () => {
    const json = mutated((j) => (j.spacing.tokens[0].value = '1rem'));
    expect(() => readTokens(json)).toThrow(/space-1 must be a px length, got "1rem"/);
    const style = mutated((j) => (j.type.groups[0].styles[0].fontSize = '34'));
    expect(() => readTokens(style)).toThrow(/fontSize must be a px length/);
  });

  test('N: a missing type style is refused, naming it', () => {
    const json = mutated((j) => {
      for (const group of j.type.groups) group.styles = group.styles.filter((s: Json) => s.name !== 'caption');
    });
    expect(() => readTokens(json)).toThrow('tokens.json: missing type style caption');
  });

  test('N: a missing section and a wrong theme list are refused', () => {
    expect(() => readTokens(mutated((j) => delete j.blur))).toThrow('missing section blur');
    expect(() => readTokens(mutated((j) => j.color.themes.pop()))).toThrow(/color\.themes must be/);
    expect(() => readTokens([])).toThrow('not an object');
  });
});

describe('src/native.ts', () => {
  test('P: the committed file equals the generator output for the committed tokens', async () => {
    const config = (await resolveConfig(nativeFile)) ?? {};
    const expected = await format(render(readTokens(committed)), { ...config, filepath: nativeFile });
    expect(readFileSync(nativeFile, 'utf8')).toBe(expected);
  });
});

describe('generate-native.mjs --check', () => {
  // A copy of the package in a temporary folder (the repository's node_modules linked in, its Prettier config copied),
  // so the committed file can be edited without touching the real one.
  const root = mkdtempSync(join(tmpdir(), 'reps-tokens-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'packages/tokens/src'), { recursive: true });
  cpSync('packages/tokens/scripts', join(root, 'packages/tokens/scripts'), { recursive: true });
  cpSync(tokensFile, join(root, tokensFile));
  // The catalogue themes are the generator's second input (themes.css, ADR-053).
  cpSync('packages/tokens/src/themes.ts', join(root, 'packages/tokens/src/themes.ts'));
  cpSync('packages/tokens/src/themes.css', join(root, 'packages/tokens/src/themes.css'));
  cpSync('.prettierrc', join(root, '.prettierrc'));
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'dir');
  const copy = join(root, nativeFile);
  const webCopy = join(root, 'packages/tokens/src/web.css');
  const check = () =>
    spawnSync(process.execPath, [join(root, 'packages/tokens/scripts/generate-native.mjs'), '--check'], {
      encoding: 'utf8',
    });

  test('P: an unedited committed file passes', () => {
    cpSync(nativeFile, copy);
    cpSync('packages/tokens/src/web.css', webCopy);
    const result = check();
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  test('N: an edited file fails and names the file', () => {
    writeFileSync(copy, `${readFileSync(nativeFile, 'utf8')}// edited by hand\n`);
    const result = check();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Out of date: packages/tokens/src/native.ts');
  });

  test('N: a missing file fails', () => {
    rmSync(copy);
    expect(existsSync(copy)).toBe(false);
    expect(check().status).toBe(1);
  });
});
