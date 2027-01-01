// Task 912 (planning/test-gaps.md, Expo): the Daily default of the journal tab, the preset buttons of edit mode, Training
// First under the workouts route and the Progres tab. The widget bodies are stubs named by their type; each tab must show
// the preset's order (the owner's).
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { JournalScreen, ProgressScreen } from '../../src/features/dashboard/screens.tsx';
import WorkoutsRoute from '../../app/(app)/(tabs)/strength.tsx';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useRouter: () => ({ push: jest.fn() }),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
  Redirect: () => null,
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/layouts.ts', () => ({
  layoutStore: { get: async () => ({ ok: true, value: null }), put: async () => undefined },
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
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: { getDashboardLayout: async () => ({ ok: true, value: null }) },
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: { listSessions: async () => ({ ok: true, value: [] }) },
}));
jest.mock('../../src/features/dashboard/views.tsx', () => {
  const { createElement } = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');
  const { MORE_SPECS } = jest.requireActual('@reps/shared/dashboard-specs-more');
  const { WIDGET_SPECS } = jest.requireActual('@reps/shared/dashboard-specs');
  const views = Object.fromEntries(
    [...WIDGET_SPECS, ...MORE_SPECS].map((spec: { type: string }) => [
      spec.type,
      { title: () => spec.type, render: () => createElement(Text, null, `body ${spec.type}`) },
    ]),
  );
  return { CLIENT_HOME_VIEWS: views, TRAINER_HOME_VIEWS: {} };
});
// The workouts screen's own content is out of scope here: it shows only the summary the route hands it.
jest.mock('../../src/features/strength/WorkoutsScreen.tsx', () => ({
  WorkoutsScreen: ({ summary }: { summary: unknown }) => summary,
}));

const DAILY = [
  'food_today',
  'goals_summary',
  'add_food',
  'water_today',
  'workout_start',
  'exercise_progress',
  'trainer_note',
];
const headers = () => screen.getAllByRole('header').map((h) => String(h.props.children));
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));

describe('dashboard presets on the phone', () => {
  it('the journal tab starts with the Daily default in its order', async () => {
    await open(<JournalScreen />);
    await waitFor(() => expect(headers()).toEqual([t('nav.journal'), ...DAILY]));
  });

  it('the preset buttons of edit mode change the layout, without the widget that needs a choice', async () => {
    await open(<JournalScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.preset.training') }));
    expect(headers().slice(1)).toEqual([
      'workout_start',
      'trainer_note',
      'workout_calendar',
      'exercise_progress',
      'food_today',
      'goals_summary',
      'water_today',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.preset.progress') }));
    expect(headers().slice(1)).toEqual([
      'workout_calendar',
      'exercise_progress',
      'water_today',
      'food_today',
      'goals_summary',
      'workout_start',
      'trainer_note',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.preset.daily') }));
    expect(headers().slice(1)).toEqual(DAILY);
  });

  it('Training First sits under the workouts, without the start card', async () => {
    await open(<WorkoutsRoute />);
    await waitFor(() =>
      expect(headers()).toEqual([
        'estimated_1rm',
        'trainer_note',
        'workout_calendar',
        'exercise_progress',
        'food_today',
        'goals_summary',
        'water_today',
      ]),
    );
  });

  it('the Progres tab shows Progress Hub, with the latest 1RM in place of a choice', async () => {
    await open(<ProgressScreen />);
    await waitFor(() =>
      expect(headers()).toEqual([
        t('progressHub.title'),
        'workout_calendar',
        'exercise_progress',
        'estimated_1rm',
        'water_today',
        'food_today',
        'goals_summary',
        'workout_start',
        'trainer_note',
      ]),
    );
    expect(await screen.findByText(tWidgets('widgets.oneRm.unset'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('dashboard.edit') })).toBeNull();
  });
});
