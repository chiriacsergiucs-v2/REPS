// "Desfă importul" on SCR-054 (audit batch B010, P5-25): each phase replaces the focused button, and the new heading,
// action or result takes focus, never the body.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { ImportSummary } from '@reps/domain-transfer/model';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { keepSentImport } from '../../../apps/web/src/domains/transfer/index.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { renderTransfer, resetTransfer } from './transfer-render.tsx';
import '../modules/transfer.ts';

const undo = vi.hoisted(() => ({ previewUndo: vi.fn(), undoImport: vi.fn() }));
vi.mock('../../../apps/web/src/domains/transfer/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  transferUndo: undo,
}));

const BATCH = 'bbbbbbbb-0000-4000-8000-000000000001' as Uuid;
const S1 = 'cccccccc-0000-4000-8000-000000000001' as Uuid;
const SUMMARY: ImportSummary = {
  batchId: BATCH,
  rowCount: 1,
  importedCount: 1,
  duplicateCount: 0,
  possibleDuplicateSkippedCount: 0,
  unresolvedCount: 0,
  needsConfirmationCount: 0,
  sessionIds: [S1],
  unresolvedLabels: [],
};

beforeEach(() => {
  undo.previewUndo.mockReset().mockImplementation(async () =>
    ok({
      removable: [{ sessionId: S1, sessionDate: '2026-04-03' as CivilDate, setCount: 1 }],
      protectedSessions: [],
    }),
  );
  undo.undoImport
    .mockReset()
    .mockImplementation(async () =>
      ok({ batchId: BATCH, removedSessionIds: [S1], protectedSessionIds: [], removedCount: 1, protectedCount: 0 }),
    );
});
afterEach(resetTransfer);

describe.each(WIDTHS)('SCR-054 undo focus at %i px', (width) => {
  test('arriving focuses the result heading, and a later render does not take the focus back', async () => {
    keepSentImport(CLIENT.id, SUMMARY);
    const { user } = renderTransfer({ route: '/cont/import/rezultat', width, transfer: fakeTransfer() });
    const heading = await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    await user.click(screen.getByRole('button', { name: t('import.undo.action') }));
    const title = await screen.findByRole('heading', { level: 2, name: t('import.undo.title') });
    await waitFor(() => expect(document.activeElement).toBe(title));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.activeElement).toBe(title);
  });

  test('preview, cancel and confirm each leave focus on what replaced the button', async () => {
    keepSentImport(CLIENT.id, SUMMARY);
    const { user } = renderTransfer({ route: '/cont/import/rezultat', width, transfer: fakeTransfer() });
    const action = () => screen.getByRole('button', { name: t('import.undo.action') });
    const title = () => screen.findByRole('heading', { level: 2, name: t('import.undo.title') });

    await user.click(await screen.findByRole('button', { name: t('import.undo.action') }));
    const first = await title();
    await waitFor(() => expect(document.activeElement).toBe(first));

    await user.click(screen.getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(document.activeElement).toBe(action()));

    await user.click(action());
    await title();
    await user.click(screen.getByRole('button', { name: t('import.undo.confirm') }));
    const done = await screen.findByText(t('import.undo.done'));
    await waitFor(() => expect(document.activeElement).toBe(done));
  });
});
