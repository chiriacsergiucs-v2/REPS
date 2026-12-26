// Today's Reps look, mapped to shadcn token names. Source: @reps/tokens, generated from the Reps design-system artifact.
export const SURFACES = ['glass', 'solid', 'outline'] as const;
export type Surface = (typeof SURFACES)[number];
type Mode = 'light' | 'dark';

import tokens from '@reps/tokens/tokens.json' with { type: 'json' };

const named = (list: ReadonlyArray<{ name: string; value: unknown }>, name: string): unknown => {
  const found = list.find((t) => t.name === name);
  if (!found) throw new Error(`token ${name} is missing from @reps/tokens`);
  return found.value;
};
/** A token's value in one of the artifact's themes; a plain string is the same in every theme. */
const read = (list: ReadonlyArray<{ name: string; value: unknown }>, name: string, theme: string): string => {
  const value = named(list, name);
  return typeof value === 'string' ? value : ((value as Record<string, string>)[theme] ?? '');
};
const color = (name: string, mode: Mode, surface: Surface) => read(tokens.color.tokens, name, `${mode}-${surface}`);
const radius = (name: string) => read(tokens.radius.tokens, name, '');
export const REPS_FONT = tokens.type.families.sans;

/** A color with alpha painted over a solid one: glass and outline surfaces are shown flat, without blur. */
export const over = (top: string, under: string) => {
  const a = top.length === 9 ? parseInt(top.slice(7), 16) / 255 : 1;
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(top.slice(i, i + 2), 16) * a + parseInt(under.slice(i, i + 2), 16) * (1 - a))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};

export function repsColors(surface: Surface, mode: Mode): Record<string, string> {
  const c = (name: string) => color(name, mode, surface);
  const bg = c('surface-100'),
    ink = c('ink'),
    brand = c('brand'),
    brandInk = c('brand-ink'),
    focus = c('focus');
  const card = over(c('surface-200'), bg),
    muted = over(`${ink}14`, card),
    border = over(c('card-border'), bg);
  const quiet = over(c('muted'), bg);
  return {
    background: bg,
    foreground: ink,
    card,
    'card-foreground': ink,
    popover: card,
    'popover-foreground': ink,
    primary: brand,
    'primary-foreground': brandInk,
    secondary: muted,
    'secondary-foreground': ink,
    muted,
    'muted-foreground': quiet,
    accent: muted,
    'accent-foreground': ink,
    destructive: c('error'),
    border,
    input: c('control-border'),
    ring: focus,
    sidebar: card,
    'sidebar-foreground': ink,
    'sidebar-primary': brand,
    'sidebar-primary-foreground': brandInk,
    'sidebar-accent': muted,
    'sidebar-accent-foreground': ink,
    'sidebar-border': border,
    'sidebar-ring': focus,
    // 1-3 follow the Reps macro bars (brand or focus, accent, fresh); Reps defines no 4th or 5th series
    'chart-1': focus,
    'chart-2': c('accent'),
    'chart-3': c('fresh'),
    'chart-4': c('warn'),
    'chart-5': quiet,
  };
}
export const repsRadius = (surface: Surface) =>
  surface === 'outline'
    ? {
        radius: radius('radius-outline-input'),
        'radius-card': radius('radius-outline-card'),
        'radius-control': radius('radius-outline-control'),
        'radius-input': radius('radius-outline-input'),
      }
    : {
        radius: radius('radius-md'),
        'radius-card': radius('radius-lg'),
        'radius-control': radius('radius-pill'),
        'radius-input': radius('radius-md'),
      };
export const repsShadow = (surface: Surface, mode: Mode) => {
  const value = read(tokens.shadow.tokens, 'glass-edge', `${mode}-${surface}`);
  return value === 'none' ? '0 0 #0000' : value;
};
