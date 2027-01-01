// "Desfă importul" on the import result screen (SCR-054, Task 199; `UndoImport`, `transferUndo`) at 390 and 1280 px:
// the preview lists the untouched sessions to remove and the revised ones that stay; a confirm sends one
// `transfer_undo_import` and shows the counts; denied, consent, offline and other failures show their own text; the
// action is absent when `undo` is not passed and with F-023 off (T-201); ro-RO (T-191, T-194..T-198, T-216). The result
// is the kept result of a resent import (G-075), so the screen opens without walking the wizard. `transferUndo` is
// replaced at the transfer domain index with an in-memory preview and command.
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { ImportSummary } from '@reps/domain-transfer/model';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import { keepSentImport, resetWizard, ResultScreen } from '../../../apps/web/src/domains/transfer/index.ts';
import type { TransferContext } from '../../../apps/web/src/domains/transfer/index.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { renderTransfer, resetTransfer, setOnline } from './transfer-render.tsx';
import '../modules/transfer.ts';

const undo = vi.hoisted(() => ({ previewUndo: vi.fn(), undoImport: vi.fn() }));
vi.mock('../../../apps/web/src/domains/transfer/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  transferUndo: undo,
}));

const BATCH = 'bbbbbbbb-0000-4000-8000-000000000001' as Uuid;
const S1 = 'cccccccc-0000-4000-8000-000000000001' as Uuid;
const S2 = 'cccccccc-0000-4000-8000-000000000002' as Uuid;
const S3 = 'cccccccc-0000-4000-8000-000000000003' as Uuid;
const SUMMARY: ImportSummary = {
  batchId: BATCH,
  rowCount: 40,
  importedCount: 38,
  duplicateCount: 2,
  possibleDuplicateSkippedCount: 0,
  unresolvedCount: 0,
  needsConfirmationCount: 0,
  sessionIds: [S1, S2, S3],
  unresolvedLabels: [],
};

beforeEach(() => {
  undo.previewUndo.mockReset().mockImplementation(async () =>
    ok({
      removable: [
        { sessionId: S1, sessionDate: '2026-04-03' as CivilDate, setCount: 12 },
        { sessionId: S2, sessionDate: '2026-04-05' as CivilDate, setCount: 1 },
      ],
      protectedSessions: [{ sessionId: S3, sessionDate: '2026-04-07' as CivilDate, setCount: 4 }],
    }),
  );
  undo.undoImport
    .mockReset()
    .mockImplementation(async (batchId: Uuid) =>
      ok({ batchId, removedSessionIds: [S1, S2], protectedSessionIds: [S3], removedCount: 2, protectedCount: 1 }),
    );
});
afterEach(async () => {
  setOnline(true);
  vi.restoreAllMocks();
  await resetTransfer();
});

const open = (width: 390 | 1280) => {
  keepSentImport(CLIENT.id, SUMMARY);
  return renderTransfer({ route: '/cont/import/rezultat', width, transfer: fakeTransfer() });
};
const action = () => screen.findByRole('button', { name: t('import.undo.action') });

describe.each(WIDTHS)('SCR-054 undo at %i px', (width) => {
  test('T-194 the result screen offers the action; opening it previews the sessions of the batch only', async () => {
    const { user } = open(width);
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(undo.previewUndo).not.toHaveBeenCalled();
    await user.click(await action());
    expect(await screen.findByRole('heading', { level: 2, name: t('import.undo.title') })).toBeTruthy();
    expect(undo.previewUndo).toHaveBeenCalledWith([S1, S2, S3]);
    expect(screen.getByText(t('import.undo.intro'))).toBeTruthy();
    const remove = screen.getByRole('region', { name: t('import.undo.removeHeading') });
    expect(
      within(remove)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['3 apr. 2026 · 12 seturi', '5 apr. 2026 · 1 set']);
    const stay = screen.getByRole('region', { name: t('import.undo.protectHeading') });
    expect(
      within(stay)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['7 apr. 2026 · 4 seturi']);
    expect(undo.undoImport).not.toHaveBeenCalled();
    expectHeadingOutline();
  });

  test('a confirm sends one transfer_undo_import with the batch and shows the counts', async () => {
    const { user } = open(width);
    await user.click(await action());
    await user.click(await screen.findByRole('button', { name: t('import.undo.confirm') }));
    expect(await screen.findByText(t('import.undo.done'))).toBeTruthy();
    expect(undo.undoImport).toHaveBeenCalledTimes(1);
    const [batchId, options] = undo.undoImport.mock.calls[0] as [Uuid, { operationId: string; accountId: AccountId }];
    expect(batchId).toBe(BATCH);
    expect(options.accountId).toBe(CLIENT.id);
    expect(options.operationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByText(t('import.undo.removedCount', { n: '2' }))).toBeTruthy();
    expect(screen.getByText(t('import.undo.protectedCount', { n: '1' }))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('import.undo.confirm') })).toBeNull();
  });

  test('Cancel in the preview goes back to the action and sends nothing', async () => {
    const { user } = open(width);
    await user.click(await action());
    await user.click(await screen.findByRole('button', { name: t('action.cancel') }));
    expect(await action()).toBeTruthy();
    expect(undo.undoImport).not.toHaveBeenCalled();
  });

  test.each([
    ['denied', { kind: 'denied' }, 'import.undo.denied'],
    ['consent', { kind: 'consent_required' }, 'consent.required'],
    ['offline', { kind: 'offline' }, 'import.needsOnline'],
    ['other', { kind: 'unauthenticated' }, 'import.undo.failed'],
  ] as const)('a failed confirm (%s) shows its own text and keeps the preview', async (_name, error, key) => {
    undo.undoImport.mockImplementation(async () => err(error));
    const { user } = open(width);
    await user.click(await action());
    await user.click(await screen.findByRole('button', { name: t('import.undo.confirm') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t(key));
    expect(screen.getByRole('button', { name: t('import.undo.confirm') })).toBeTruthy();
    expect(screen.queryByText(t('import.undo.done'))).toBeNull();
  });

  test('a failed preview shows its own text on the action', async () => {
    undo.previewUndo.mockImplementation(async () => err({ kind: 'offline' }));
    const { user } = open(width);
    await user.click(await action());
    expect((await screen.findByRole('alert')).textContent).toBe(t('import.undo.previewFailed'));
    expect(await action()).toBeTruthy();
  });

  test('nothing left to remove: the confirm is blocked with that reason and sends nothing', async () => {
    undo.previewUndo.mockImplementation(async () =>
      ok({
        removable: [],
        protectedSessions: [{ sessionId: S3, sessionDate: '2026-04-07' as CivilDate, setCount: 4 }],
      }),
    );
    const { user } = open(width);
    await user.click(await action());
    const confirm = await screen.findByRole('button', { name: t('import.undo.confirm') });
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getAllByText(t('import.undo.nothingToRemove')).length).toBeGreaterThan(0);
    await user.click(confirm);
    expect(undo.undoImport).not.toHaveBeenCalled();
  });

  test('offline the action is blocked with the connection reason and reads nothing', async () => {
    setOnline(false);
    const { user } = open(width);
    const button = await action();
    expect(button.getAttribute('aria-disabled')).toBe('true');
    await user.click(button);
    expect(undo.previewUndo).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getAllByText(t('import.needsOnline')).length).toBeGreaterThan(0));
  });
});

describe('absent action (T-201)', () => {
  const ctx = (): TransferContext => ({
    data: fakeTransfer(),
    accountId: CLIENT.id,
    online: true,
    zone: 'Europe/Bucharest' as IanaZone,
    now: () => '2026-12-08T10:00:00.000Z' as Instant,
    nav: {
      file: '/cont/import',
      columns: '/cont/import/coloane',
      exercises: '/cont/import/exercitii',
      preview: '/cont/import/previzualizare',
      result: '/cont/import/rezultat',
      account: '/cont',
      workouts: '/antrenamente',
      href: (path) => path,
      go: () => undefined,
    },
  });

  test('when `undo` is not passed the result screen has no undo action', async () => {
    keepSentImport(CLIENT.id, SUMMARY);
    render(<ResultScreen ctx={ctx()} />);
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('import.undo.action') })).toBeNull();
    cleanup();
    resetWizard();
  });

  test('when `undo` is passed the same screen has it', async () => {
    keepSentImport(CLIENT.id, SUMMARY);
    render(<ResultScreen ctx={ctx()} undo={undo} />);
    expect(await screen.findByRole('button', { name: t('import.undo.action') })).toBeTruthy();
    cleanup();
    resetWizard();
  });

  test('with F-023 off the result route is not mounted', async () => {
    vi.stubGlobal('__FEATURE_F_023__', false);
    vi.resetModules();
    const routes = await import('../../../apps/web/src/app/routes.ts');
    expect(routes.ROUTES.some((r) => r.pattern === '/cont/import/rezultat')).toBe(false);
    vi.unstubAllGlobals();
  });
});
