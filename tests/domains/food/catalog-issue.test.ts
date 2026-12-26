// Task 332: prepareCatalogIssue refuses without clamping and keeps only the re-encoded photos.
import { describe, expect, test, vi } from 'vitest';
import { CATALOG_ISSUE_MAX_DESCRIPTION, CATALOG_ISSUE_MAX_PHOTO_BYTES, prepareCatalogIssue } from '@reps/domain-food';

type Photo = { type: string; size: number; tag: string };
const photo = (tag: string, over: Partial<Photo> = {}): Photo => ({ type: 'image/jpeg', size: 10, tag, ...over });
const clean = async (p: Photo): Promise<Photo> => ({ ...p, tag: `${p.tag}-clean` });

describe('Task 332 prepareCatalogIssue', () => {
  test.each([
    ['nothing to report', { description: '  ', photos: [] }, 'required'],
    ['a long description', { description: 'a'.repeat(CATALOG_ISSUE_MAX_DESCRIPTION + 1), photos: [] }, 'too_long'],
    ['five photos', { description: '', photos: [1, 2, 3, 4, 5].map((n) => photo(String(n))) }, 'too_many'],
    ['another type', { description: '', photos: [photo('a', { type: 'image/gif' })] }, 'unsupported_type'],
    [
      'a large photo',
      { description: '', photos: [photo('a', { size: CATALOG_ISSUE_MAX_PHOTO_BYTES + 1 })] },
      'too_large',
    ],
  ])('refuses %s and re-encodes nothing', async (_name, draft, code) => {
    const reencode = vi.fn(clean);
    const done = await prepareCatalogIssue(draft, reencode);
    expect(!done.ok && done.error.map((p) => p.code)).toContain(code);
    expect(reencode).not.toHaveBeenCalled();
  });

  test('only re-encoded photos are returned and the description is trimmed', async () => {
    const done = await prepareCatalogIssue({ description: ' x ', photos: [photo('a'), photo('b')] }, clean);
    expect(done.ok && done.value.description).toBe('x');
    expect(done.ok && done.value.photos.map((p) => p.tag)).toEqual(['a-clean', 'b-clean']);
  });

  test('a photo that cannot be written, or grows too large, refuses the report', async () => {
    const draft = { description: '', photos: [photo('a'), photo('b')] };
    const unreadable = await prepareCatalogIssue(draft, async (p) => (p.tag === 'b' ? null : p));
    expect(!unreadable.ok && unreadable.error.map((p) => [p.code, p.position])).toEqual([['unreadable', 2]]);
    const grown = await prepareCatalogIssue(draft, async (p) => ({ ...p, size: CATALOG_ISSUE_MAX_PHOTO_BYTES + 1 }));
    expect(!grown.ok && grown.error.map((p) => p.code)).toEqual(['too_large', 'too_large']);
  });
});
