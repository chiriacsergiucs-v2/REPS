// D-729 catch-up, phone shell and accessibility rows of planning/test-gaps.md: the not-found screen (UI audit T14), the
// dashboard's widget retry names, start-workout error banner and one solid button (UI audit T13), the kit's edges and
// wrapping on light (audit B048), section headings, the error state and the date field error border (audit B033), and the
// theme with reduced transparency and "reps" (Task 912).
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { FALLBACK_DEFAULTS } from '@reps/shared/appearance';
import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';
import type { AccountId } from '@reps/shared/ids';
import { themes } from '@reps/tokens';
import { Banner, KitStateView, MacroBar, StatTile, ThemeProvider, useTheme, WeekStrip, AppText } from '@reps/ui-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { TestInstance } from 'test-renderer';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockReplace = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    router: { back: jest.fn(), push: jest.fn(), replace: (to: unknown) => mockReplace(to) },
    useRouter: () => ({ push: jest.fn() }),
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
    discardImportDraft: jest.fn(async () => undefined),
    discardSentImport: jest.fn(async () => undefined),
  },
  clearImportSession: jest.fn(),
}));
const mockStrength = { loadDraft: jest.fn(), startDraft: jest.fn() };
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_t, name: string) => (mockStrength as Record<string, unknown>)[name] }),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodData: {
    getFoodDay: jest.fn(async () => ({ ok: false, error: { kind: 'offline' } })),
    getGoals: jest.fn(async () => ({ ok: true, value: [] })),
  },
}));
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: {
    getDashboardLayout: jest.fn(async () => ({ ok: true, value: null })),
    setDashboardLayout: jest.fn(),
  },
}));

import NotFoundRoute from '../../app/+not-found.tsx';
import { DashboardHost } from '../../src/features/dashboard/Host.tsx';
import { CLIENT_HOME_VIEWS } from '../../src/features/dashboard/views.tsx';
import { DateField } from '../../src/features/DateField.tsx';
import { AppearanceProvider, parseChoice, useAppearance } from '../../src/platform/appearance.tsx';
import { Section } from '../../src/features/ui.tsx';

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const themed = (ui: ReactElement, themeId: 'light-solid' | 'light-glass' | 'light-outline' = 'light-solid') =>
  render(
    <SafeAreaProvider initialMetrics={inset}>
      <ThemeProvider themeId={themeId}>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );
const style = (node: TestInstance) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const luminance = (hex: string) => {
  const part = (at: number) => {
    const v = parseInt(hex.slice(at, at + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * part(1) + 0.7152 * part(3) + 0.0722 * part(5);
};
const contrast = (a: string, b: string) =>
  (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
const LIGHT = ['light-glass', 'light-solid', 'light-outline'] as const;

beforeEach(() => jest.clearAllMocks());

describe('UI audit T14: the not-found screen', () => {
  it.each([
    ['signed in', session, () => t('notFound.home')],
    ['signed out', null, () => t('nav.signIn')],
  ] as const)('%s shows the Romanian title and leads home', async (_name, restored, label) => {
    await renderInSession(<NotFoundRoute />, fakeIdentity({ restoreSession: async () => ok(restored) }), {
      gate: false,
    });
    expect(await screen.findByText(t('notFound.title'))).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: label() }));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
});

describe('UI audit T13: the client home widgets', () => {
  const FOOD = t('journal.food.heading');
  const open = () =>
    renderInSession(
      <DashboardHost
        surface="client_home"
        accountId={ACCOUNT_ID as AccountId}
        registry={WIDGET_SPECS}
        views={CLIENT_HOME_VIEWS}
        enabled={new Set(WIDGET_SPECS.map((spec) => spec.feature))}
        titleOf={(type) => CLIENT_HOME_VIEWS[type]?.title() ?? type}
      />,
      fakeIdentity({ restoreSession: async () => ok(session) }),
    );

  beforeEach(() => {
    mockStrength.loadDraft.mockResolvedValue(ok(null));
    mockStrength.startDraft.mockResolvedValue(err({ kind: 'storage_unavailable' }));
  });

  it('names a failed widget retry after the widget', async () => {
    await open();
    expect(
      await screen.findByRole('button', {
        name: tWidgets('dashboard.action', { action: t('action.retry'), widget: FOOD }),
      }),
    ).toBeTruthy();
  });

  it('a start that fails shows an error banner, and only one button is solid', async () => {
    await open();
    await screen.findByRole('button', { name: t('journal.addFood') });
    await fireEvent.press(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    const message = await screen.findByText(t('active.storageUnavailable'));
    let banner: TestInstance | null = message;
    while (banner && banner.props.accessibilityRole !== 'alert') banner = banner.parent;
    expect(banner).toBeTruthy();
    const solid = screen.getAllByRole('button').filter((b) => style(b).borderWidth === 0);
    expect(solid.map((b) => b.props.accessibilityLabel)).toEqual([t('journal.addFood')]);
  });
});

describe('audit B048: kit edges and wrapping on light', () => {
  it.each(LIGHT)('the control border is at least 3:1 on the surfaces of %s', (id) => {
    const { controlBorder, surface100 } = themes[id].colors;
    expect(contrast(controlBorder, surface100)).toBeGreaterThanOrEqual(3);
  });

  it('WeekStrip marks have the control border edge', async () => {
    const day = (date: string, status: 'logged' | 'goal') => ({
      date,
      weekday: 'lu',
      dayNumber: date.slice(-2),
      status,
      statusText: date,
    });
    await themed(
      <WeekStrip
        label="Săptămâna"
        days={[day('2026-12-14', 'logged'), day('2026-12-15', 'goal')]}
        selected="2026-12-14"
        onSelect={jest.fn()}
      />,
    );
    const marks = screen.container.queryAll((node) => style(node)?.width === 8 && style(node)?.height === 8);
    expect(marks.length).toBeGreaterThan(0);
    for (const mark of marks) expect(style(mark).borderColor).toBe(themes['light-solid'].colors.controlBorder);
  });

  it('MacroBar has an edged track and its label and value wrap', async () => {
    await themed(<MacroBar label="Proteine" valueText="92 / 140 g" fraction={0.6} />);
    const track = screen.container.queryAll((node) => style(node)?.height === 10);
    expect(track.length).toBeGreaterThan(0);
    expect(style(track[0] as TestInstance).borderColor).toBe(themes['light-solid'].colors.controlBorder);
    expect(screen.container.queryAll((node) => style(node)?.flexWrap === 'wrap').length).toBeGreaterThan(0);
  });

  it('StatTile value and unit wrap at large text', async () => {
    await themed(<StatTile label="Energie" value="1.850" unit="kcal" />);
    expect(screen.container.queryAll((node) => style(node)?.flexWrap === 'wrap').length).toBeGreaterThan(0);
  });

  it('Banner edges are 3:1 or more on a card, and its actions wrap', async () => {
    const colors = themes['light-solid'].colors;
    for (const edge of [colors.ok, colors.controlBorder, colors.accent, colors.error])
      expect(contrast(edge, colors.surface200)).toBeGreaterThanOrEqual(3);
    await themed(<Banner tone="info" text="Info" action={{ label: 'Deschide', onPress: jest.fn() }} />);
    expect(
      screen.container.queryAll((node) => style(node)?.borderColor === colors.controlBorder).length,
    ).toBeGreaterThan(0);
    expect(screen.container.queryAll((node) => style(node)?.flexWrap === 'wrap').length).toBeGreaterThan(0);
  });
});

describe('audit B033: headings and errors', () => {
  it('a section title is read as a heading', async () => {
    await themed(
      <Section title={t('session.comments')}>
        <AppText>x</AppText>
      </Section>,
    );
    expect(screen.getByRole('header', { name: t('session.comments') })).toBeTruthy();
  });

  it('an error state is announced once, however often it is drawn', async () => {
    const speak = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const state = () => (
      <SafeAreaProvider initialMetrics={inset}>
        <ThemeProvider themeId="light-solid">
          <KitStateView
            state={{ kind: 'error', text: 'Nu s-a putut încărca.', retryLabel: t('action.retry'), onRetry: jest.fn() }}
          />
        </ThemeProvider>
      </SafeAreaProvider>
    );
    const view = await render(state());
    await view.rerender(state());
    expect(speak.mock.calls.filter((c) => c[0] === 'Nu s-a putut încărca.')).toHaveLength(1);
    speak.mockRestore();
  });

  it('a date field with an error has the error border', async () => {
    await themed(<DateField label="Data" value="" initial="2026-12-22" onChange={jest.fn()} errorText="Greșit" />);
    expect(style(screen.getByRole('button', { name: 'Data' })).borderColor).toBe(themes['light-solid'].colors.error);
  });
});

describe('Task 912: the theme on the phone', () => {
  it('"reps" is no design choice', () => {
    expect(parseChoice('{"design":"reps"}').design).toBeUndefined();
  });

  it('a phone that asks for reduced transparency draws glass as solid', async () => {
    const info = AccessibilityInfo as { isReduceTransparencyEnabled?: (() => Promise<boolean>) | undefined };
    const original = info.isReduceTransparencyEnabled;
    info.isReduceTransparencyEnabled = async () => true;
    function Theme() {
      const { choice } = useAppearance();
      return <AppText>{`${useTheme().id}:${choice.surface ?? 'default'}`}</AppText>;
    }
    await render(
      <AppearanceProvider defaults={{ ...FALLBACK_DEFAULTS, surface: 'glass' }}>
        <Theme />
      </AppearanceProvider>,
    );
    await act(async () => undefined);
    await waitFor(() => expect(screen.getByText('light-solid:default')).toBeTruthy());
    info.isReduceTransparencyEnabled = original;
  });
});
