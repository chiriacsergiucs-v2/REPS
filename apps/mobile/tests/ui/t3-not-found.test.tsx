// planning/test-gaps.md (UI audit T14): the phone's screen for an unknown path is Romanian and leads home, signed in and
// signed out.
import { t } from '@reps/i18n';
import { fireEvent, screen } from '@testing-library/react-native';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ router: { replace: (to: string) => mockReplace(to) } }));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
  },
  clearImportSession: jest.fn(),
}));

import NotFoundRoute from '../../app/+not-found.tsx';

beforeEach(() => jest.clearAllMocks());

it.each([
  ['signed in', () => ok(session), 'notFound.home'],
  ['signed out', () => err({ kind: 'unauthenticated' }), 'nav.signIn'],
] as const)('%s: says the page is not found and leads to "/"', async (_name, restore, key) => {
  await renderInSession(<NotFoundRoute />, fakeIdentity({ restoreSession: async () => restore() as never }), {
    gate: false,
  });
  expect(screen.getByText(t('notFound.title'))).toBeTruthy();
  await fireEvent.press(await screen.findByRole('button', { name: t(key) }));
  expect(mockReplace).toHaveBeenCalledWith('/');
});
