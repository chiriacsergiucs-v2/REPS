// Audit batch B026 (P5-51, P5-61): each radio names its group in its hint and a group error is read once; the schedule's
// change sheet lists what is set for the day, not the words of the buttons that set it.
import { weekStartOfDate } from '@reps/domain-strength';
import { formatCivilDate, t } from '@reps/i18n';
import { civilDateAt, deviceZone } from '@reps/shared/time';
import { ChoiceGroup, ThemeProvider } from '@reps/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { state } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-strength-mocks.tsx').expoRouter());
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
const mockReadWeek = jest.fn();
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  backendScheduleServer: { readWeekSchedule: (...args: unknown[]) => mockReadWeek(...args) },
}));

import { AccentSection } from '../../src/features/identity/AccentSection.tsx';
import { ScheduleScreen } from '../../src/features/strength/ScheduleScreen.tsx';
import { AppearanceProvider } from '../../src/platform/appearance.tsx';

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

beforeEach(() => {
  jest.clearAllMocks();
  state.online = true;
});

it('each radio has the group name as hint; the error is in the first hint only and announced once', async () => {
  await render(
    <ThemeProvider>
      <ChoiceGroup
        legend="Unitate"
        value={null}
        options={[
          { value: 'kg', label: 'kg' },
          { value: 'lb', label: 'lb' },
          { value: 'st', label: 'st' },
        ]}
        onChange={jest.fn()}
        errorText="Alege o unitate"
      />
    </ThemeProvider>,
  );
  expect(screen.getAllByRole('radio').map((radio) => radio.props.accessibilityHint)).toEqual([
    'Unitate. Alege o unitate',
    'Unitate',
    'Unitate',
  ]);
  expect(announce.mock.calls).toEqual([['Alege o unitate']]);
});

it('accent dots name their group in the hint', async () => {
  await render(
    <SafeAreaProvider initialMetrics={inset}>
      <AppearanceProvider>
        <AccentSection />
      </AppearanceProvider>
    </SafeAreaProvider>,
  );
  const radios = screen.getAllByRole('radio');
  expect(radios).toHaveLength(3);
  for (const radio of radios) expect(radio.props.accessibilityHint).toBe(t('account.theme.accent'));
});

it('the change sheet lists the status of an override, not the action of its button', async () => {
  const monday = weekStartOfDate(civilDateAt(new Date().toISOString() as never, deviceZone()));
  mockReadWeek.mockImplementation(async () =>
    ok({
      weekStart: monday,
      days: [{ weekday: 1, dayType: 'hard', plannedRoutineId: 'r1', revision: 3 }],
      overrides: [{ date: monday, action: 'skip', detail: null, revision: 2 }],
    }),
  );
  await renderInSession(<ScheduleScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
  const day = t('schedule.weekday.1');
  const status = t('schedule.status.skip');
  expect(
    await screen.findByText(t('schedule.override.on', { day, status: status.toLocaleLowerCase('ro-RO') })),
  ).toBeTruthy();
  await fireEvent.press(
    screen.getByRole('button', {
      name: t('schedule.changeDay', { day: day.toLocaleLowerCase('ro-RO'), date: formatCivilDate(monday, 'dayMonth') }),
    }),
  );
  expect(await screen.findByText(t('schedule.sheet.current'))).toBeTruthy();
  expect(screen.getByText(status)).toBeTruthy();
  // The action's words appear once, as the radio that sets it.
  expect(screen.getAllByText(t('schedule.action.skip'))).toHaveLength(1);
});
