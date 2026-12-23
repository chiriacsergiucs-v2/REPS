// Test catch-up (planning/test-gaps.md, W4 L-1, L-2, L-69): the picker's copy of a read CSV is deleted, and sign-out
// removes the exported CSV files from the cache. The Expo file modules are fakes over one in-memory cache.
import { act, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { fakeIdentity, ok, renderInSession, session } from '../ui/harness.tsx';

const mockCache = new Map<string, Uint8Array>();
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get name(): string {
      return this.uri.split('/').at(-1) ?? '';
    }
    async bytes(): Promise<Uint8Array> {
      const found = mockCache.get(this.uri);
      if (!found) throw new Error('no such file');
      return found;
    }
    delete(): void {
      mockCache.delete(this.uri);
    }
  }
  class Directory {
    list(): File[] {
      return [...mockCache.keys()].map((uri) => new File(uri));
    }
  }
  return { File, Directory, Paths: { cache: { uri: 'file:///cache' } } };
});
jest.mock('../../src/platform/commands.ts', () => ({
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

import { pickCsvFile } from '../../src/platform/files.ts';
import { useSession } from '../../src/session/session.tsx';

const picker = jest.requireMock<{ getDocumentAsync: jest.Mock }>('expo-document-picker');
const bytes = new Uint8Array([1, 2, 3]);

beforeEach(() => {
  jest.clearAllMocks();
  mockCache.clear();
});

describe('journal files in the cache', () => {
  it("deletes the picker's copy once it is read", async () => {
    mockCache.set('file:///cache/picked.csv', bytes);
    picker.getDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///cache/picked.csv', name: 'picked.csv' }],
    });
    expect(await pickCsvFile()).toEqual({ name: 'picked.csv', bytes });
    expect(mockCache.size).toBe(0);
  });

  it('removes the exported CSV, JSON and picture files at sign-out, and only those', async () => {
    mockCache.set('file:///cache/antrenamente.csv', bytes);
    mockCache.set('file:///cache/mancare.csv', bytes);
    mockCache.set('file:///cache/reps-jurnal-2026-12-18.json', bytes);
    mockCache.set('file:///cache/reps.png', bytes);
    mockCache.set('file:///cache/other.bin', bytes);
    let leave: () => Promise<void> = async () => undefined;
    function Probe() {
      const { account, signOut } = useSession();
      leave = signOut;
      return <Text>{account ? 'in' : 'out'}</Text>;
    }
    await renderInSession(
      <Probe />,
      fakeIdentity({ restoreSession: async () => ok(session), signOut: async () => ok(undefined) as never }),
      { gate: false },
    );
    await screen.findByText('in');
    expect(mockCache.size).toBe(5);
    await act(async () => leave());
    expect([...mockCache.keys()]).toEqual(['file:///cache/other.bin']);
  });
});
