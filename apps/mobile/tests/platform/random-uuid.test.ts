// Task 715 (D-729 catch-up for Task 708): the randomUUID shim for runtimes without it. It leaves a native one alone,
// builds a version 4 id from getRandomValues, and refuses (with a logged code) when there is no secure source.
import { ensureRandomUuid, randomUuid, RandomUuidUnavailableError } from '../../src/platform/random-uuid.ts';
import { sha256Hex, utf8Bytes } from '../../src/features/transfer/hash.ts';

type Scope = { crypto?: unknown };
const scope = globalThis as unknown as Scope;
const original = scope.crypto;
afterEach(() => {
  scope.crypto = original;
  jest.restoreAllMocks();
});

const UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const filler = () => {
  let n = 0;
  return (bytes: Uint8Array) => {
    for (let i = 0; i < bytes.length; i++) bytes[i] = (n += 37) & 0xff;
    return bytes;
  };
};

describe('ensureRandomUuid and randomUuid', () => {
  it('leaves an existing randomUUID alone', () => {
    const native = jest.fn(() => 'native-id');
    scope.crypto = { randomUUID: native };
    ensureRandomUuid();
    expect(randomUuid()).toBe('native-id');
    expect((scope.crypto as { randomUUID: unknown }).randomUUID).toBe(native);
  });
  it('installs a version 4 generator from getRandomValues when randomUUID is missing', () => {
    scope.crypto = { getRandomValues: filler() };
    ensureRandomUuid();
    const id = (scope.crypto as { randomUUID(): string }).randomUUID();
    expect(id).toMatch(UUID4);
  });
  it('gives different ids on two calls and is safe to call twice', () => {
    scope.crypto = { getRandomValues: filler() };
    ensureRandomUuid();
    const first = (scope.crypto as { randomUUID: unknown }).randomUUID;
    ensureRandomUuid();
    expect((scope.crypto as { randomUUID: unknown }).randomUUID).toBe(first);
    expect(randomUuid()).not.toBe(randomUuid());
  });
  it('throws RandomUuidUnavailableError with a code when there is no secure random source, and does not fall back to a weak source', () => {
    scope.crypto = {};
    expect(() => ensureRandomUuid()).toThrow(RandomUuidUnavailableError);
    scope.crypto = undefined;
    expect(() => randomUuid()).toThrow(expect.objectContaining({ code: 'random_uuid_unavailable' }));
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
