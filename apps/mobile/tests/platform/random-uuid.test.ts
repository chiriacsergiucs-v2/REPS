// Task 715 (D-729 catch-up for Task 708) and Task 720: the uuid source is expo-crypto's randomUUID (Question 178). It adds the
// global only when absent, never replaces a native one, and refuses (with a logged code) when there is no secure source.
import { randomUUID as mockNativeUuid } from 'expo-crypto';
import { ensureRandomUuid, randomUuid, RandomUuidUnavailableError } from '../../src/platform/random-uuid.ts';
import { sha256Hex, utf8Bytes } from '../../src/features/transfer/hash.ts';

jest.mock('expo-crypto', () => ({ randomUUID: jest.fn() }));

type Scope = { crypto?: unknown };
const scope = globalThis as unknown as Scope;
const original = scope.crypto;
const native = mockNativeUuid as jest.Mock;
beforeEach(() => {
  native.mockReset();
  native.mockImplementation(() => '11111111-1111-4111-8111-111111111111');
});
afterEach(() => {
  Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true, writable: true });
  jest.restoreAllMocks();
});
const setCrypto = (value: unknown) =>
  Object.defineProperty(globalThis, 'crypto', { value, configurable: true, writable: true });

describe('randomUuid and ensureRandomUuid (expo-crypto)', () => {
  it('returns the expo-crypto id', () => {
    expect(randomUuid()).toBe('11111111-1111-4111-8111-111111111111');
  });
  it('leaves an existing randomUUID alone', () => {
    const existing = jest.fn(() => 'web-id');
    setCrypto({ randomUUID: existing });
    ensureRandomUuid();
    expect((scope.crypto as { randomUUID: unknown }).randomUUID).toBe(existing);
    expect(native).not.toHaveBeenCalled();
  });
  it('adds randomUUID to an existing crypto object that lacks it', () => {
    setCrypto({ getRandomValues: () => undefined });
    ensureRandomUuid();
    expect((scope.crypto as { randomUUID(): string }).randomUUID()).toBe('11111111-1111-4111-8111-111111111111');
  });
  it('creates the crypto global when there is none, and is safe to call twice', () => {
    setCrypto(undefined);
    ensureRandomUuid();
    const first = (scope.crypto as { randomUUID: unknown }).randomUUID;
    ensureRandomUuid();
    expect((scope.crypto as { randomUUID: unknown }).randomUUID).toBe(first);
  });
  it('throws RandomUuidUnavailableError with a code when expo-crypto has no secure source, and does not fall back', () => {
    native.mockImplementation(() => {
      throw new Error('no native module');
    });
    expect(() => randomUuid()).toThrow(expect.objectContaining({ code: 'random_uuid_unavailable' }));
    setCrypto({});
    expect(() => ensureRandomUuid()).toThrow(RandomUuidUnavailableError);
  });
  it('throws when expo-crypto answers with something that is not an id', () => {
    native.mockImplementation(() => '');
    expect(() => randomUuid()).toThrow(RandomUuidUnavailableError);
  });
  it('throws when crypto cannot be extended', () => {
    setCrypto(Object.freeze({}));
    expect(() => ensureRandomUuid()).toThrow(RandomUuidUnavailableError);
  });
});

describe('utf8Bytes and sha256Hex (the file fingerprint of a pasted import)', () => {
  // Reference digests computed with Python hashlib (SHA-256 of the UTF-8 text); 'x' repeated n times for the padding edges.
  const vectors: ReadonlyArray<readonly [string, string]> = [
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['a', 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    ['Genuflexiuni 100 kg × 5', '25958ec8dad16f4e89036be9b36b837e2fd9928ec8a4dbf0359e0b071f3de3ed'],
    ['ăâîșț', '73a0c377d8aaa68bc765c2890373ac9e006ef9c988b005457d60d25d84c5c02f'],
    ['𝄞 music', 'a6c7763cd0dd2fc2a98d6956704246eadaf12973d22a420740cb27847d6bd7de'],
    ['x'.repeat(55), 'd5e285683cd4efc02d021a5c62014694958901005d6f71e89e0989fac77e4072'],
    ['x'.repeat(56), '04c26261370ee7541549d16dee320c723e3fd14671e66a099afe0a377c16888e'],
    ['x'.repeat(64), '7ce100971f64e7001e8fe5a51973ecdfe1ced42befe7ee8d5fd6219506b5393c'],
    ['x'.repeat(1000), '44f8354494a5ba03ba1792a8d3e9c534c47a9181980fde7a3f44b06ef2ae7c7f'],
  ];
  it.each(vectors)('equals the reference SHA-256 for %j', (text, digest) => {
    expect(sha256Hex(utf8Bytes(text))).toBe(digest);
  });
  it('encodes UTF-8 like TextEncoder, with a lone surrogate as U+FFFD', () => {
    expect([...utf8Bytes('ș€𝄞')]).toEqual([...new TextEncoder().encode('ș€𝄞')]);
    expect([...utf8Bytes('\ud800')]).toEqual([0xef, 0xbf, 0xbd]);
  });
});
