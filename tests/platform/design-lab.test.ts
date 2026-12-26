// Task 920: the design lab's seed codes, token export and presets.
import { describe, expect, test } from 'vitest';
import tokens from '../../packages/tokens/tokens.json' with { type: 'json' };
import {
  GROUPS,
  SURFACES,
  decode,
  encode,
  exportCss,
  exportJson,
  noEdits,
  repsSeeds,
  theme,
  type Seeds,
} from '../../apps/web/design/src/theme.ts';

const seeds = Object.fromEntries(GROUPS.map((g, i) => [g, 1000 + i])) as Seeds;

describe('Task 920 design lab', () => {
  test('a seed code restores the same style, edits included', () => {
    const edits = noEdits();
    edits.light.primary = '#112233';
    const back = decode(encode(seeds, edits));
    expect(back).toEqual({ seeds, edits });
    expect(back && theme(back.seeds, 'dark', back.edits)).toEqual(theme(seeds, 'dark', edits));
  });

  test('the export holds every token', () => {
    const css = exportCss(seeds);
    const json = JSON.parse(exportJson(seeds)) as { light: object; dark: object };
    for (const mode of ['light', 'dark'] as const) {
      const made = theme(seeds, mode);
      expect(Object.keys(json[mode])).toEqual(Object.keys(made.colors));
      for (const name of [...Object.keys(made.colors), ...Object.keys(made.shared)])
        expect(css).toContain(`--${name}:`);
    }
  });

  test.each(SURFACES.flatMap((s) => (['light', 'dark'] as const).map((m) => [s, m] as const)))(
    'preset %s %s uses the @reps/tokens colors',
    (surface, mode) => {
      const value = (name: string) => {
        const found = tokens.color.tokens.find((t) => t.name === name)?.value as string | Record<string, string>;
        return typeof found === 'string' ? found : found[`${mode}-${surface}`];
      };
      const made = theme(repsSeeds(surface), mode).colors;
      expect([made.background, made.foreground, made.primary]).toEqual(
        ['surface-100', 'ink', 'brand'].map(value),
      );
    },
  );
});
