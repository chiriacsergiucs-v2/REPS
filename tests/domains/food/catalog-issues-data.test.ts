// Task 333 (F-135, C-FO-48): upload first, then one report command. The backend door and the command layer are fakes.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const uploadFile = vi.fn();
const query = vi.fn();
const runCommand = vi.fn();

vi.mock('@reps/backend/backend', () => ({ uploadFile, query, callFunction: vi.fn() }));
vi.mock('@reps/backend/commands', async (original) => ({
  ...(await original<typeof import('@reps/backend/commands')>()),
  runCommand,
}));

const { foodCatalogIssues, prepareCatalogIssue } = await import('@reps/domain-food');
import type { AccountId, OperationId } from '@reps/shared/ids';

const opts = {
  accountId: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId,
  operationId: '7c9e6679-7425-40de-944b-e07fc1f90ae7' as OperationId,
};
const paths = [`${opts.accountId}/${opts.operationId}/1.jpg`, `${opts.accountId}/${opts.operationId}/2.png`];

async function report() {
  const photo = (type: string) => ({ type, size: 3, data: new ArrayBuffer(3) });
  const prepared = await prepareCatalogIssue(
    { description: 'wrong', photos: [photo('image/jpeg'), photo('image/png')] },
    async (p) => p,
  );
  if (!prepared.ok) throw new Error('fixture');
  return prepared.value;
}

beforeEach(() => {
  uploadFile.mockReset().mockResolvedValue({ kind: 'stored' });
  runCommand.mockReset().mockResolvedValue({ ok: true, value: {} });
  query.mockReset();
});

describe('Task 333 catalog issue adapter', () => {
  test('uploads each photo, then reports their paths once', async () => {
    await foodCatalogIssues.reportCatalogIssue(await report(), opts);
    expect(uploadFile.mock.calls.map((call) => call[1])).toEqual(paths);
    expect(runCommand).toHaveBeenCalledExactlyOnceWith(
      'food_report_catalog_issue',
      { p_report: { description: 'wrong', photoPaths: paths } },
      opts,
    );
  });

  test.each([
    [{ kind: 'refused' }, { kind: 'upload_refused', position: 2 }],
    [{ kind: 'unconfirmed' }, { kind: 'unconfirmed' }],
    [{ kind: 'offline' }, { kind: 'offline' }],
  ])('a failed upload (%o) is a typed error and creates no report', async (outcome, error) => {
    uploadFile.mockResolvedValueOnce({ kind: 'stored' }).mockResolvedValueOnce(outcome);
    expect(await foodCatalogIssues.reportCatalogIssue(await report(), opts)).toEqual({ ok: false, error });
    expect(runCommand).not.toHaveBeenCalled();
  });

  test('a retry sends the same paths under the same operation id', async () => {
    uploadFile.mockResolvedValueOnce({ kind: 'unconfirmed' });
    const prepared = await report();
    await foodCatalogIssues.reportCatalogIssue(prepared, opts);
    await foodCatalogIssues.reportCatalogIssue(prepared, opts);
    expect(uploadFile.mock.calls.map((call) => call[1])).toEqual([paths[0], ...paths]);
    expect(runCommand).toHaveBeenCalledOnce();
  });

  test('lists the reports newest first with their photos in order', async () => {
    const rows = (value: unknown[]) => ({ ok: true, value });
    query
      .mockResolvedValueOnce(
        rows([
          { reportId: 'a', description: null, createdAt: '2026-12-01T00:00:00Z' },
          { reportId: 'b', description: 'x', createdAt: '2026-12-02T00:00:00Z' },
        ]),
      )
      .mockResolvedValueOnce(
        rows([
          { reportId: 'a', position: 2, storagePath: 'p2' },
          { reportId: 'a', position: 1, storagePath: 'p1' },
        ]),
      );
    const listed = await foodCatalogIssues.listCatalogIssues({ accountId: opts.accountId });
    expect(listed.ok && listed.value.map((r) => [r.reportId, r.photos.map((p) => p.storagePath)])).toEqual([
      ['b', []],
      ['a', ['p1', 'p2']],
    ]);
  });
});
