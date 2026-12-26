// planning/test-gaps.md: audit P5-89, the discard questions of the phone's comment, note and week tag forms. Cancel, Edit
// and Clear with unsent text ask first; keeping the text leaves it.
import { t } from '@reps/i18n';
import { fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
  },
  clearImportSession: jest.fn(),
}));
const mockPorts: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockPorts[name] ??= jest.fn()) }),
}));
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockPorts[name] ??= jest.fn()) }),
  coachingWeekTags: new Proxy({}, { get: (_t, name: string) => (mockPorts[name] ??= jest.fn()) }),
}));

import { SessionCoaching } from '../../src/features/coaching/session-coaching.tsx';
import { TRAINER_HOME_VIEWS } from '../../src/features/dashboard/views.tsx';

const SID = '66666666-6666-4666-8666-666666666666' as never;
const REL = '44444444-4444-4444-8444-444444444444';
const note = {
  id: 'n1',
  sessionId: SID,
  trainerId: ACCOUNT_ID,
  authorName: 'Dan',
  authorEmail: 'dan@exemplu.ro',
  body: 'Prima notă',
  reviewedRevision: 1,
  sessionRevision: 1,
  workoutChangedAfterNote: false,
  firstPublishedAt: '2026-12-10T10:00:00.000Z',
  editedAt: null,
  revision: 1,
};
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
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const port = (name: string, value: unknown) => {
  mockPorts[name] = jest.fn(async () => ok(value));
};
const button = async (name: string | RegExp) => screen.findByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(await button(name));
let alert: jest.SpyInstance;
/** Answers the last question with the button of this style. */
const answer = async (style: 'cancel' | 'destructive') => {
  const buttons = alert.mock.calls.at(-1)?.[2] as { style: string; onPress?: () => void }[];
  const { act } = jest.requireActual('@testing-library/react-native');
  await act(async () => buttons.find((b) => b.style === style)?.onPress?.());
};

beforeEach(() => {
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  port('listSessionNotes', [note]);
  port('listSessionComments', [comment]);
  port('recordNoteDisplayed', undefined);
});

describe('comment form', () => {
  const show = () =>
    open(<SessionCoaching mode="client" accountId={ACCOUNT_ID} sessionId={SID} hasConnection audience={['Dan']} />);

  it('Cancel with typed words asks; keep leaves them, discard closes the form', async () => {
    await show();
    await press(t('comment.add'));
    await fireEvent.changeText(screen.getByLabelText(t('comment.label')), 'ciornă');
    await press(t('action.cancel'));
    expect(alert).toHaveBeenCalledTimes(1);
    await answer('cancel');
    expect(screen.getByDisplayValue('ciornă')).toBeTruthy();
    await press(t('action.cancel'));
    await answer('destructive');
    expect(screen.queryByDisplayValue('ciornă')).toBeNull();
    expect(screen.getByRole('button', { name: t('comment.add') })).toBeTruthy();
  });

  it('Edit of a comment over typed words asks first', async () => {
    await show();
    await press(t('comment.add'));
    await fireEvent.changeText(screen.getByLabelText(t('comment.label')), 'ciornă');
    await press(new RegExp(`^${t('action.edit')}`));
    expect(alert).toHaveBeenCalledTimes(1);
    await answer('cancel');
    expect(screen.getByDisplayValue('ciornă')).toBeTruthy();
    await press(new RegExp(`^${t('action.edit')}`));
    await answer('destructive');
    expect(screen.getByDisplayValue('Mă simt bine')).toBeTruthy();
  });

  it('Cancel of an empty form asks nothing', async () => {
    await show();
    await press(t('comment.add'));
    await press(t('action.cancel'));
    expect(alert).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(t('comment.label'))).toBeNull();
  });
});

describe('trainer note form', () => {
  it('Cancel of a changed note asks; keep leaves the text, discard empties the form', async () => {
    await open(
      <SessionCoaching
        mode="trainer"
        accountId={ACCOUNT_ID}
        sessionId={SID}
        sessionRevision={1}
        clientAuthor="Ana"
        onDenied={jest.fn()}
      />,
    );
    await press(new RegExp(`^${t('note.editAction')}`));
    await fireEvent.changeText(screen.getByLabelText(t('note.label')), 'alt text');
    await press(t('action.cancel'));
    expect(alert).toHaveBeenCalledTimes(1);
    await answer('cancel');
    expect(screen.getByDisplayValue('alt text')).toBeTruthy();
    await press(t('action.cancel'));
    await answer('destructive');
    expect(screen.queryByDisplayValue('alt text')).toBeNull();
    expect(screen.queryByRole('button', { name: t('action.cancel') })).toBeNull();
  });
});

describe('week tag form', () => {
  const connection = {
    relationshipId: REL,
    clientId: '77777777-7777-4777-8777-777777777777',
    myPosition: 'trainer',
    clientLabel: null,
    clientName: 'Ana',
    clientEmail: 'ana@exemplu.ro',
    grants: {},
  };
  const field = () => screen.findByLabelText(t('coaching.tags.field', { client: 'Ana' }));

  it('Clear with a tag not saved asks; keep leaves it, discard clears', async () => {
    port('listMyConnections', [connection]);
    port('listWeekTags', [{ relationshipId: REL, tag: 'vacanță' }]);
    port('clearWeekTag', null);
    await open(<>{TRAINER_HOME_VIEWS.weekly_tags?.render({ id: 'w', type: 'weekly_tags', size: 'M', config: {} })}</>);
    await fireEvent.changeText(await field(), 'deload');
    await press(new RegExp(`^${t('coaching.tags.clear')}`));
    expect(alert).toHaveBeenCalledTimes(1);
    await answer('cancel');
    expect(screen.getByDisplayValue('deload')).toBeTruthy();
    expect(mockPorts.clearWeekTag).not.toHaveBeenCalled();
    await press(new RegExp(`^${t('coaching.tags.clear')}`));
    await answer('destructive');
    expect(mockPorts.clearWeekTag).toHaveBeenCalledTimes(1);
  });
});
