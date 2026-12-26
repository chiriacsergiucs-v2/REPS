// Task 913 (planning/test-gaps.md, Expo): the real file door for a layout file: the size is checked before the read, and
// the picker's copy is removed. The picker and the file system are fakes.
import { pickJsonFile } from '../../src/platform/files.ts';

const mockPick = jest.fn();
const mockFile = { size: 0, text: jest.fn(async () => '{}'), delete: jest.fn() };
jest.mock('expo-document-picker', () => ({ getDocumentAsync: (options: unknown) => mockPick(options) }));
jest.mock('expo-file-system', () => ({
  File: function File() {
    return mockFile;
  },
  Directory: null,
  Paths: { cache: 'cache' },
}));
jest.mock('expo-sharing', () => ({}));

beforeEach(() => {
  jest.clearAllMocks();
  mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///picked.json', name: 'picked.json' }] });
});

it('a file over the limit is too large and is never read', async () => {
  mockFile.size = 101;
  expect(await pickJsonFile(100)).toBe('too_large');
  expect(mockFile.text).not.toHaveBeenCalled();
  expect(mockFile.delete).toHaveBeenCalledTimes(1);
});

it('a file at the limit gives its text, and the copy is removed', async () => {
  mockFile.size = 100;
  expect(await pickJsonFile(100)).toEqual({ text: '{}' });
  expect(mockFile.delete).toHaveBeenCalledTimes(1);
});

it('a cancelled pick is null', async () => {
  mockPick.mockResolvedValue({ canceled: true, assets: null });
  expect(await pickJsonFile(100)).toBeNull();
});
