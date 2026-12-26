// planning/test-gaps.md: audit P5-93 (WeekStrip, MacroBar, StatTile and Banner on the light themes: 3:1 edges and wrap) and
// P5-97 (section headings, the kit's error state announced once, the date field's error border). Contrast is computed
// over the page colour under a translucent card; large text itself needs a device.
import { themes, type ThemeId } from '@reps/tokens';
import { applyDesign, DESIGN_IDS, type DesignId } from '@reps/tokens/themes';
import { Banner, KitStateView, MacroBar, StatTile, ThemeProvider, WeekStrip } from '@reps/ui-native';
import { render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import type { TestInstance } from 'test-renderer';
import { DateField } from '../../src/features/DateField.tsx';
import { Section, SectionCard } from '../../src/features/ui.tsx';

const flat = (node: TestInstance) => (StyleSheet.flatten(node.props.style as never) ?? {}) as Record<string, unknown>;
const up = (node: TestInstance, key: string): unknown => {
  for (let n: TestInstance | null = node; n; n = n.parent) {
    const value = flat(n)[key];
    if (value !== undefined) return value;
  }
  throw new Error(`no ${key}`);
};
const find = (root: TestInstance, test: (style: Record<string, unknown>) => boolean) =>
  root.queryAll((n) => typeof n.type === 'string' && test(flat(n)));

type Rgba = [number, number, number, number];
const rgba = (hex: string): Rgba => {
  const part = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return [part(1), part(3), part(5), hex.length === 9 ? part(7) / 255 : 1];
};
const over = (top: Rgba, base: Rgba): Rgba => [
  ...([0, 1, 2].map((i) => (top[i] as number) * top[3] + (base[i] as number) * (1 - top[3])) as [
    number,
    number,
    number,
  ]),
  1,
];
const luminance = (c: Rgba) =>
  [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
    const s = (c[i] as number) / 255;
    return sum + weight * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
  }, 0);
const ratio = (a: Rgba, b: Rgba) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

const LIGHT = (Object.keys(themes) as ThemeId[]).filter((id) => themes[id].scheme === 'light');
const CASES = LIGHT.flatMap((themeId) => DESIGN_IDS.map((design) => [themeId, design] as const));
const colours = (themeId: ThemeId, design: DesignId) => applyDesign(themes[themeId], design).colors;
/** The edge colour against the card it sits on, drawn over the page. */
const edgeRatio = (edge: unknown, themeId: ThemeId, design: DesignId) => {
  const c = colours(themeId, design);
  const card = over(rgba(c.surface200), rgba(c.surface100));
  return ratio(over(rgba(edge as string), card), card);
};
const draw = (ui: ReactElement, themeId: ThemeId, design: DesignId) =>
  render(
    <ThemeProvider themeId={themeId} design={design}>
      {ui}
    </ThemeProvider>,
  );

describe('kit edges on the light themes', () => {
  it.each(CASES)('%s under %s: the week marks have a 3:1 edge', async (themeId, design) => {
    const day = (date: string, status: 'logged' | 'goal') => ({
      date,
      weekday: 'lu',
      dayNumber: '1',
      status,
      statusText: date,
    });
    await draw(
      <WeekStrip
        label="s"
        days={[day('2026-12-21', 'logged'), day('2026-12-22', 'goal')]}
        selected=""
        onSelect={jest.fn()}
      />,
      themeId,
      design,
    );
    const marks = find(screen.container, (s) => s.width === 8 && s.height === 8);
    expect(marks).toHaveLength(2);
    for (const mark of marks) expect(edgeRatio(flat(mark).borderColor, themeId, design)).toBeGreaterThanOrEqual(3);
  });

  it.each(CASES)('%s under %s: the macro track and the end of its fill have a 3:1 edge', async (themeId, design) => {
    await draw(<MacroBar label="Proteine" valueText="92 / 140 g" fraction={0.6} />, themeId, design);
    const track = find(screen.container, (s) => s.height === 10)[0] as TestInstance;
    const fill = find(screen.container, (s) => s.width === '60%')[0] as TestInstance;
    expect(edgeRatio(flat(track).borderColor, themeId, design)).toBeGreaterThanOrEqual(3);
    expect(flat(fill).borderRightWidth).toBe(1);
    expect(edgeRatio(flat(fill).borderColor, themeId, design)).toBeGreaterThanOrEqual(3);
  });

  it.each(CASES.flatMap((c) => (['ok', 'info', 'warn', 'error'] as const).map((tone) => [...c, tone] as const)))(
    '%s under %s: the %s banner has a 3:1 edge',
    async (themeId, design, tone) => {
      await draw(<Banner tone={tone} text="mesaj" />, themeId, design);
      expect(edgeRatio(up(screen.getByText('mesaj'), 'borderColor'), themeId, design)).toBeGreaterThanOrEqual(3);
    },
  );
});

describe('kit wrap', () => {
  it('lets the value and unit, the label and value, and the banner buttons wrap', async () => {
    await draw(
      <>
        <StatTile label="Greutate" value="81,4" unit="kilograme" />
        <MacroBar label="Carbohidrați" valueText="120 / 300 g" fraction={0.4} />
        <Banner
          tone="info"
          text="mesaj"
          action={{ label: 'Deschide', onPress: jest.fn() }}
          dismiss={{ label: 'Închide', onPress: jest.fn() }}
        />
      </>,
      'light-outline',
      'reps',
    );
    for (const element of [
      screen.getByText('81,4'),
      screen.getByText('Carbohidrați'),
      screen.getByRole('button', { name: 'Deschide' }),
    ])
      expect(up(element, 'flexWrap')).toBe('wrap');
  });
});

describe('headings and errors (P5-97)', () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  beforeEach(() => announce.mockClear());

  it('a section and a section card title are headings', async () => {
    await draw(
      <>
        <Section title="Primul">{null}</Section>
        <SectionCard title="Al doilea">{null}</SectionCard>
      </>,
      'light-outline',
      'reps',
    );
    expect(screen.getByRole('header', { name: 'Primul' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Al doilea' })).toBeTruthy();
  });

  it('the kit error state is an alert, announced once', async () => {
    const state = { kind: 'error' as const, text: 'Nu s-a putut citi', retryLabel: 'Reîncearcă', onRetry: jest.fn() };
    const view = await draw(<KitStateView state={state} />, 'light-outline', 'reps');
    await view.rerender(
      <ThemeProvider themeId="light-outline">
        <KitStateView state={state} />
      </ThemeProvider>,
    );
    expect(screen.container.queryAll((n) => n.props.accessibilityRole === 'alert')).toHaveLength(1);
    expect(announce.mock.calls.filter(([m]) => m === state.text)).toHaveLength(1);
  });

  it('a date field with an error has the error border and reads the error', async () => {
    await draw(
      <DateField label="Data" initial="2026-12-01" value="" onChange={jest.fn()} errorText="Alege data." />,
      'light-outline',
      'reps',
    );
    const field = screen.getByRole('button', { name: 'Data' });
    expect(flat(field).borderColor).toBe(colours('light-outline', 'reps').error);
    expect(field.props.accessibilityHint).toBe('Alege data.');
  });
});
