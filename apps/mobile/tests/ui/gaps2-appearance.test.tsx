// planning/test-gaps.md "Task 229" (native half): the accent is kept per account. "Goal audit batch E" (S42): the phone
// chart takes the dark token for its line on the light themes. The same-device store is a fake in memory.
import { FALLBACK_DEFAULTS } from '@reps/shared/appearance';
import type { AccountId } from '@reps/shared/ids';
import { themes, type ThemeId } from '@reps/tokens';
import { ThemeProvider, useTheme } from '@reps/ui-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { AccentSection } from '../../src/features/identity/AccentSection.tsx';
import { LineChart } from '../../src/features/overview/LineChart.tsx';
import { AppearanceProvider, useAccountAccent } from '../../src/platform/appearance.tsx';

const mockStored = new Map<string, { accountId: string; accent: string }>();
const mockGet = jest.fn();
jest.mock('@reps/device', () => ({
  ...jest.requireActual('@reps/device'),
  settingsStore: {
    get: (accountId: string) => mockGet(accountId),
    put: async (value: { accountId: string; accent: string }) => {
      mockStored.set(value.accountId, value);
      return { ok: true };
    },
  },
}));

const colors = themes['dark-glass'].colors;
const ANA = 'ana' as AccountId;
const BOB = 'bob' as AccountId;

function Bound({ accountId }: { accountId: AccountId | null }) {
  useAccountAccent(accountId);
  return <Text testID="brand">{useTheme().colors.brand}</Text>;
}
const tree = (accountId: AccountId | null) => (
  <AppearanceProvider defaults={{ ...FALLBACK_DEFAULTS, mode: 'dark' }}>
    <AccentSection />
    <Bound accountId={accountId} />
  </AppearanceProvider>
);
const brand = () => screen.getByTestId('brand').props.children as string;
const choose = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));

beforeEach(() => {
  mockStored.clear();
  mockGet.mockReset();
  mockGet.mockImplementation(async (accountId: string) => ({ ok: true, value: mockStored.get(accountId) ?? null }));
});

describe('the accent of an account', () => {
  it('survives a restart, and another account or nobody gets the brand colour', async () => {
    const first = await render(tree(ANA));
    await choose('Indigo');
    expect(brand()).toBe(colors.accent);
    await first.unmount();

    const view = await render(tree(ANA));
    expect(brand()).toBe(colors.accent);
    await view.rerender(tree(BOB));
    expect(brand()).toBe(colors.brand);
    await view.rerender(tree(ANA));
    expect(brand()).toBe(colors.accent);
    await view.rerender(tree(null));
    expect(brand()).toBe(colors.brand);
  });

  it('a choice made while the stored one is read wins', async () => {
    let answer: (value: unknown) => void = () => undefined;
    mockGet.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    await render(tree(ANA));
    await choose('Turcoaz');
    await act(async () => answer({ ok: true, value: { accountId: ANA, accent: 'accent' } }));
    expect(brand()).toBe(colors.fresh);
    expect(mockStored.get(ANA)?.accent).toBe('fresh');
  });

  it('a choice while signed out is stored for nobody', async () => {
    await render(tree(null));
    await choose('Indigo');
    expect(mockStored.size).toBe(0);
  });
});

describe('the phone chart line', () => {
  const lineColour = async (themeId: ThemeId) => {
    await render(
      <ThemeProvider themeId={themeId}>
        <LineChart
          points={[
            { label: 'a', value: 1 },
            { label: 'b', value: 2 },
          ]}
        />
      </ThemeProvider>,
    );
    const points = screen.container.queryAll((node) => {
      const style = StyleSheet.flatten(node.props.style as never) as { width?: number; height?: number } | undefined;
      return style?.width === 6 && style.height === 6;
    });
    expect(points).toHaveLength(2);
    return (StyleSheet.flatten(points[0]?.props.style as never) as { backgroundColor: string }).backgroundColor;
  };

  it.each(['light-solid', 'light-glass', 'light-outline'] as const)('%s: takes the dark token', async (id) => {
    expect(await lineColour(id)).toBe(themes[id].colors.focus);
  });
  it.each(['dark-solid', 'dark-glass'] as const)('%s: keeps the brand colour', async (id) => {
    expect(await lineColour(id)).toBe(themes[id].colors.brand);
  });
});
