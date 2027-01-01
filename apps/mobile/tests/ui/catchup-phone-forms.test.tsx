// D-729 catch-up, phone form rows of planning/test-gaps.md: the routine prefill, the unconfirmed activity and the
// Android back guards (audit B009), the sign-in speech and focus per attempt (audit B016), the discard questions of the
// comment, note and week-tag forms (audit B033), the import row dialog and the compare picker (audit B6), the portion
// hint, export headings, compare table and pull to refresh of the clients (UI audit T13, B6).
import { t, tFood, tJournal } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { usePreventRemove } from 'expo-router';
import { AccessibilityInfo, Alert, StyleSheet } from 'react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = {
    push: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => ({ relationshipId: '44444444-4444-4444-8444-444444444444' }),
    Redirect: () => null,
    useNavigation: () => ({ dispatch: jest.fn() }),
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
/** One fake per port method; a method a test did not set answers "offline". */
const mockPorts: Record<string, jest.Mock> = {};
function mockPort() {
  return new Proxy(
    {},
    {
      get: (_target, name: string) =>
        name === 'then'
          ? undefined
          : (mockPorts[name] ??= jest.fn(async () => ({ ok: false, error: { kind: 'offline' } }))),
    },
  );
}
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  transferData: mockPort(),
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: mockPort(),
  loadActivityServer: async () => mockPort(),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodData: mockPort(),
  foodPersonalFoods: mockPort(),
  foodSuggestions: mockPort(),
  foodRoutineItems: mockPort(),
}));
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: mockPort(),
  coachingWeekTags: mockPort(),
}));
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: mockPort(),
}));

import { adoptAccount, resetWizard, updateWizard } from '@reps/domain-transfer';
import { ClientsScreen } from '../../src/features/coaching/clients-screen.tsx';
import { SessionCoaching } from '../../src/features/coaching/session-coaching.tsx';
import { TRAINER_HOME_VIEWS } from '../../src/features/dashboard/views.tsx';
import { CompareScreen } from '../../src/features/food/CompareScreen.tsx';
import { FoodEntryScreen } from '../../src/features/food/EntryScreen.tsx';
import { RoutineScreen } from '../../src/features/food/RoutineScreen.tsx';
import { SignInScreen } from '../../src/features/identity/SignInScreen.tsx';
import { ActivityScreen } from '../../src/features/strength/ActivityScreen.tsx';
import { ExportScreen } from '../../src/features/transfer/export-screen.tsx';
import { PreviewScreen } from '../../src/features/transfer/preview-screen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
type AlertButton = { style?: string; onPress?: () => void };
let alert: jest.SpyInstance;
const answer = (style: 'destructive' | 'cancel') =>
  act(async () => (alert.mock.lastCall?.[2] as AlertButton[]).find((b) => b.style === style)?.onPress?.());
/** The latest Android back / iOS swipe guard the screen registered. */
const guard = () => (usePreventRemove as jest.Mock).mock.lastCall as [boolean, (e: unknown) => void];
const back = () => act(async () => guard()[1]({ data: { action: 'back' } }));
const port = (name: string, value: unknown) => {
  mockPorts[name] = jest.fn(async () => ok(value));
};

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockPorts)) Reflect.deleteProperty(mockPorts, key);
  // What the session provider reads when it restores the account.
  port('readSentImport', null);
  port('purgeImportRecordsExcept', undefined);
  port('discardImportDraft', undefined);
  port('discardSentImport', undefined);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => alert.mockRestore());

describe('audit B009: the routine editor', () => {
  const item = {
    id: 'r1',
    revision: 1,
    foodName: 'Ovăz',
    labelEnergyValue: '1500',
    energyUnit: 'kcal',
    basis: 'per_100_g',
    portionQuantity: '1250.5',
    weekdays: [1],
    active: true,
  };
  beforeEach(() => port('getRoutineSources', { items: [item] }));

  it('prefills a value of 1000 or more without grouping', async () => {
    await open(<RoutineScreen itemId={'r1' as never} />);
    expect((await screen.findByLabelText(t('food.form.value'))).props.value).toBe('1500');
    expect(screen.getByLabelText(t('food.form.portion')).props.value).toBe('1250,5');
  });

  it('back closes an untouched editor at once, and asks before it drops typed values', async () => {
    await open(<RoutineScreen itemId={'r1' as never} />);
    await screen.findByLabelText(t('food.form.value'));
    await back();
    expect(alert).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(t('food.form.value'))).toBeNull();
    await press(t('food.routine.add'));
    await fireEvent.changeText(screen.getByLabelText(t('food.form.name')), 'Lapte');
    await back();
    expect(alert).toHaveBeenCalledTimes(1);
    await answer('cancel');
    expect(screen.getByLabelText(t('food.form.name')).props.value).toBe('Lapte');
    await back();
    await answer('destructive');
    expect(screen.queryByLabelText(t('food.form.name'))).toBeNull();
    expect(screen.getByRole('button', { name: t('food.routine.add') })).toBeTruthy();
  });
});

describe('audit B009: the activity form', () => {
  const fill = async () => {
    await press(tActivity('activity.add'));
    await fireEvent.changeText(screen.getByLabelText(tActivity('activity.field.kind')), 'Alergare');
    await fireEvent.changeText(screen.getByLabelText(tActivity('activity.field.minutes')), '30');
  };
  beforeEach(() => port('listActivities', []));

  it('an empty day says so and offers to add one', async () => {
    await open(<ActivityScreen />);
    expect(await screen.findByText(tActivity('activity.empty'))).toBeTruthy();
    expect(screen.getByRole('button', { name: tActivity('activity.add') })).toBeTruthy();
  });

  it('an unconfirmed save says so, locks the fields and offers Retry', async () => {
    mockPorts.logActivity = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await open(<ActivityScreen />);
    await fill();
    await press(t('action.save'));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    expect(screen.getByLabelText(tActivity('activity.field.kind')).props.editable).toBe(false);
    await press(t('action.retry'));
    await waitFor(() => expect(mockPorts.logActivity).toHaveBeenCalledTimes(2));
  });

  it('back closes the form, not the screen, and asks before it drops typed values', async () => {
    await open(<ActivityScreen />);
    await press(tActivity('activity.add'));
    expect(guard()[0]).toBe(true);
    await back();
    expect(alert).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(tActivity('activity.field.kind'))).toBeNull();
    await fill();
    await back();
    expect(alert).toHaveBeenCalledTimes(1);
    await answer('cancel');
    expect(screen.getByLabelText(tActivity('activity.field.kind')).props.value).toBe('Alergare');
    await back();
    await answer('destructive');
    expect(screen.queryByLabelText(tActivity('activity.field.kind'))).toBeNull();
    expect(guard()[0]).toBe(false);
  });
});

describe('audit B016, B6: the sign-in form', () => {
  const signIn = (extra: Record<string, unknown> = {}) =>
    renderInSession(<SignInScreen />, fakeIdentity({ restoreSession: async () => ok(null), ...extra }), {
      gate: false,
    });

  it('every refused submit speaks again and focuses the invalid field', async () => {
    const speak = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
    await signIn({ requestSignInCode: jest.fn() });
    await fireEvent.changeText(await screen.findByLabelText(t('auth.email.label')), 'gresit');
    await press(t('auth.sendCode'));
    await press(t('auth.sendCode'));
    expect(speak.mock.calls.filter((c) => c[0] === t('auth.email.invalid'))).toHaveLength(2);
    expect(focus.mock.calls.filter((c) => c[1] === 'focus')).toHaveLength(2);
    speak.mockRestore();
    focus.mockRestore();
  });

  it('the keyboard "send" key sends the code and "go" signs in', async () => {
    const requestSignInCode = jest.fn(async () => ok(undefined));
    const verifySignInCode = jest.fn(async () => ok(session));
    await signIn({ requestSignInCode, verifySignInCode });
    const email = await screen.findByLabelText(t('auth.email.label'));
    expect(email.props.returnKeyType).toBe('send');
    await fireEvent.changeText(email, 'ana@exemplu.ro');
    await act(async () => screen.getByLabelText(t('auth.email.label')).props.onSubmitEditing());
    expect(requestSignInCode).toHaveBeenCalledTimes(1);
    const code = await screen.findByLabelText(t('auth.code.label'));
    expect(code.props.returnKeyType).toBe('go');
    await fireEvent.changeText(code, '123456');
    await act(async () => screen.getByLabelText(t('auth.code.label')).props.onSubmitEditing());
    expect(verifySignInCode).toHaveBeenCalledWith({ email: 'ana@exemplu.ro', code: '123456' });
  });
});

describe('audit B033: the discard questions of the coaching forms', () => {
  const SID = '66666666-6666-4666-8666-666666666666' as never;
  const comment = {
    id: 'c1',
    sessionId: SID,
    clientId: ACCOUNT_ID,
    body: 'Mă simt bine',
    createdAt: '2026-12-10T12:00:00.000Z',
    editedAt: null,
    deletedAt: null,
    revision: 1,
  };
  const note = {
    id: 'n1',
    sessionId: SID,
    trainerId: ACCOUNT_ID,
    authorName: 'Dan',
    authorEmail: 'dan@exemplu.ro',
    body: 'Bravo',
    reviewedRevision: 1,
    sessionRevision: 1,
    workoutChangedAfterNote: false,
    firstPublishedAt: '2026-12-10T10:00:00.000Z',
    editedAt: null,
    revision: 1,
  };

  it('comment: Edit and Cancel with unsent text ask first; keeping leaves it', async () => {
    port('listSessionNotes', []);
    port('listSessionComments', [comment]);
    await open(
      <SessionCoaching mode="client" accountId={ACCOUNT_ID} sessionId={SID} hasConnection audience={['Dan']} />,
    );
    const edit = new RegExp(`^${t('action.edit')}: `);
    await press(t('comment.add'));
    await fireEvent.changeText(screen.getByLabelText(t('comment.label')), 'Netrimis');
    await press(edit);
    expect(alert).toHaveBeenCalledTimes(1);
    await answer('cancel');
    expect(screen.getByLabelText(t('comment.label')).props.value).toBe('Netrimis');
    await press(t('action.cancel'));
    expect(alert).toHaveBeenCalledTimes(2);
    await answer('destructive');
    expect(screen.queryByLabelText(t('comment.label'))).toBeNull();
  });

  it('note: Cancel and Edit with unsent text ask first; an unchanged one leaves at once', async () => {
    port('listSessionNotes', [note]);
    port('listSessionComments', []);
    await open(
      <SessionCoaching
        mode="trainer"
        accountId={ACCOUNT_ID}
        sessionId={SID}
        sessionRevision={1}
        clientAuthor="Maria"
        onDenied={jest.fn()}
      />,
    );
    const edit = new RegExp(`^${t('note.editAction')}`);
    await press(edit);
    await press(t('action.cancel'));
    expect(alert).not.toHaveBeenCalled();
    await press(edit);
    await fireEvent.changeText(screen.getByLabelText(t('note.label')), 'Alt text');
    await press(t('action.cancel'));
    await press(edit);
    expect(alert).toHaveBeenCalledTimes(2);
    await answer('cancel');
    expect(screen.getByLabelText(t('note.label')).props.value).toBe('Alt text');
  });

  it('week tag: Clear with an unsaved tag asks first, and clears only after the yes', async () => {
    const REL = '66666666-6666-4666-8666-666666666666';
    port('listMyConnections', [
      {
        relationshipId: REL,
        clientId: '77777777-7777-4777-8777-777777777777',
        myPosition: 'trainer',
        clientLabel: null,
        clientName: 'Ana',
        clientEmail: 'ana@exemplu.ro',
        grants: { workouts: { state: 'shared' }, nutrition: { state: 'shared' } },
      },
    ]);
    port('listWeekTags', [{ relationshipId: REL, tag: 'Forță' }]);
    port('clearWeekTag', null);
    await open(<>{TRAINER_HOME_VIEWS.weekly_tags?.render({ id: 'w', type: 'weekly_tags', size: 'M', config: {} })}</>);
    const clear = new RegExp(`^${t('coaching.tags.clear')}: `);
    const field = await screen.findByDisplayValue('Forță');
    await fireEvent.changeText(field, 'Volum');
    await press(clear);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockPorts.clearWeekTag).not.toHaveBeenCalled();
    await answer('cancel');
    expect(screen.getByDisplayValue('Volum')).toBeTruthy();
    await press(clear);
    await answer('destructive');
    await waitFor(() => expect(mockPorts.clearWeekTag).toHaveBeenCalledTimes(1));
  });
});

describe('audit B6: the import row dialog', () => {
  beforeEach(() => {
    resetWizard();
    adoptAccount(ACCOUNT_ID);
    updateWizard({
      file: {
        name: 'x.csv',
        text: 'Data;Exercitiu;Greutate;Rep;Unitate\n10.12.2026;Genuflexiuni;100;5;\n',
        fingerprint: 'f'.repeat(64),
      },
      format: { delimiter: 'semicolon', dateOrder: 'dmy', decimalMark: 'point', headerRow: true },
      mapping: {
        date: 0,
        exercise: 1,
        load: 2,
        reps: 3,
        unitSource: 'column',
        unitColumn: 4,
        unitFixed: null,
        setOrder: null,
        session: null,
      },
      loadReading: { kind: 'total', bar: '', collars: '' },
      links: { Genuflexiuni: { kind: 'new' } },
    } as never);
    port('getImportCandidates', { importedFingerprints: [], loggedOn: [] });
  });

  it('closes an untouched row at once, and asks before it drops a change', async () => {
    await open(<PreviewScreen />);
    const openRow = new RegExp(t('import.confirmRow'));
    await press(openRow);
    await press(t('import.leave'));
    expect(alert).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(t('import.field.reps'))).toBeNull();
    await press(openRow);
    await fireEvent.changeText(screen.getByLabelText(t('import.field.reps')), '6');
    await press(t('import.leave'));
    expect(alert).toHaveBeenCalledTimes(1);
    await answer('cancel');
    expect(screen.getByLabelText(t('import.field.reps')).props.value).toBe('6');
    await press(t('import.leave'));
    await answer('destructive');
    expect(screen.queryByLabelText(t('import.field.reps'))).toBeNull();
  });
});

describe('UI audit T13, B6: compare', () => {
  const food = (id: string, name: string) => ({
    id,
    name,
    basis: 'per_100_g',
    energyValue: '100',
    energyUnit: 'kcal',
    proteinPerBasis: '4',
    fatPerBasis: null,
    carbohydratePerBasis: '6',
  });
  beforeEach(() => port('listPersonalFoods', [food('p1', 'Iaurt'), food('p2', 'Lapte')]));

  it('draws no table until both foods are picked; the picked one is named', async () => {
    await open(<CompareScreen />);
    const table = () => screen.queryByText(tFoodMarks('food.compare.per100g'));
    expect(await screen.findByText(tFoodMarks('food.compare.hint'))).toBeTruthy();
    expect(table()).toBeNull();
    await press(tFoodMarks('food.compare.chooseFirst'));
    await press('Iaurt');
    expect(screen.getByText('Iaurt')).toBeTruthy();
    expect(table()).toBeNull();
    await press(tFoodMarks('food.compare.chooseSecond'));
    await press('Lapte');
    expect(table()).toBeTruthy();
  });

  it('a swipe back in the picker closes the picker and keeps the choice', async () => {
    await open(<CompareScreen />);
    await press(tFoodMarks('food.compare.chooseFirst'));
    await press('Iaurt');
    await press(tFoodMarks('food.compare.chooseSecond'));
    expect(guard()[0]).toBe(true);
    await back();
    expect(screen.getByText('Iaurt')).toBeTruthy();
    expect(screen.getByRole('button', { name: tFoodMarks('food.compare.chooseSecond') })).toBeTruthy();
    expect(guard()[0]).toBe(false);
  });
});

describe('UI audit T13: hints, headings and one solid button', () => {
  it('the label form shows the portion help as text, not as a placeholder', async () => {
    await open(<FoodEntryScreen mode="label" date={'2026-12-10' as never} manual />);
    expect(await screen.findByText(t('food.form.sameState'))).toBeTruthy();
    expect(screen.getByLabelText(t('food.form.portion')).props.placeholder).toBeUndefined();
  });

  it('the export screen has three headings and one solid button', async () => {
    await open(<ExportScreen />);
    for (const name of [t('export.title'), tFood('exportFood.title'), tJournal('exportJournal.title')])
      expect(await screen.findByRole('header', { name })).toBeTruthy();
    const solid = screen.getAllByRole('button').filter((b) => StyleSheet.flatten(b.props.style).borderWidth === 0);
    expect(solid.map((b) => b.props.accessibilityLabel)).toEqual([t('export.send')]);
  });
});

describe('audit B6: pull to refresh on the clients', () => {
  it('reads the connections again', async () => {
    port('listMyConnections', []);
    await open(<ClientsScreen />);
    await screen.findByText(t('conn.noClients'));
    const reads = mockPorts.listMyConnections?.mock.calls.length ?? 0;
    // The refresh control is a prop of the scroll view, not a host node of its own.
    const [list] = screen.container.queryAll((node) => node.props.refreshControl !== undefined);
    expect(list).toBeTruthy();
    // Not returned: the refresh settles only after the read, which runs once this act ends.
    await act(async () => {
      void list?.props.refreshControl.props.onRefresh();
    });
    await waitFor(() => expect(mockPorts.listMyConnections?.mock.calls.length).toBeGreaterThan(reads));
  });
});
