// The steps of "Importă" (SCR-053; SM-5 rows 11, 20, 22; BR-019) over the wizard store.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  EMPTY_MAPPING,
  fixImportRow,
  prepareImport,
  sendPendingImport,
  type PreviewRow,
  sentImportFor,
} from '@reps/domain-transfer';
import { resetWizard, updateWizard, wizardState } from '../../../packages/domain-transfer/src/data/wizard-store.ts';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { IanaZone } from '@reps/shared/time';

const ME = 'acc' as AccountId;
const opts = {
  zone: 'Europe/Bucharest' as IanaZone,
  newOperationId: () => 'op-1' as OperationId,
  newId: () => 'id-1' as Uuid,
};
const pending = { operationId: 'op-1' as OperationId, payload: { rows: [] } as never };
const callbacks = () => ({ sending: vi.fn(), stored: vi.fn(), refused: vi.fn() });

beforeEach(() => resetWizard(ME));

describe('fixImportRow', () => {
  test('changes to one row add up and leave the others', () => {
    fixImportRow(2, { reps: 5 });
    fixImportRow(2, { unit: 'kg' });
    fixImportRow(3, { importAnyway: true });
    expect(wizardState().fixes).toEqual({ 2: { reps: 5, unit: 'kg' }, 3: { importAnyway: true } });
  });
});

describe('prepareImport', () => {
  const ready = () =>
    updateWizard({
      file: { name: 'a.csv', text: 'x', fingerprint: 'fp' },
      format: { delimiter: 'semicolon', dateOrder: 'dmy', decimalMark: 'comma', headerRow: false },
      mapping: { ...EMPTY_MAPPING, date: 0, exercise: 1, load: 2, reps: 3, unitSource: 'fixed', unitFixed: 'kg' },
    });
  const preview: PreviewRow[] = [];

  test('does nothing while a choice is missing', () => {
    prepareImport(preview, opts);
    ready();
    prepareImport(null, opts);
    updateWizard({ mapping: EMPTY_MAPPING });
    prepareImport(preview, opts);
    expect(wizardState().pending).toBeNull();
  });

  test('builds the payload once with its operation id', () => {
    ready();
    prepareImport(preview, opts);
    expect(wizardState().pending).toMatchObject({ operationId: 'op-1', payload: { fileFingerprint: 'fp' } });
  });
});

describe('sendPendingImport', () => {
  test('without a pending import nothing is sent', async () => {
    const importWorkouts = vi.fn();
    const on = callbacks();
    await sendPendingImport({ importWorkouts }, ME, on);
    expect(importWorkouts).not.toHaveBeenCalled();
    expect(on.sending).not.toHaveBeenCalled();
  });

  test('a stored import keeps the result and drops the pending one', async () => {
    updateWizard({ pending });
    const on = callbacks();
    const importWorkouts = vi.fn(async () => {
      expect(wizardState().phase).toBe('sending');
      return { ok: true as const, value: { batchId: 'b' } as never };
    });
    await sendPendingImport({ importWorkouts }, ME, on);
    expect(importWorkouts).toHaveBeenCalledWith(pending.payload, { operationId: 'op-1', accountId: ME });
    expect(wizardState()).toMatchObject({ phase: 'editing', pending: null, result: { batchId: 'b' } });
    expect([on.sending.mock.calls.length, on.stored.mock.calls.length, on.refused.mock.calls.length]).toEqual([
      1, 1, 0,
    ]);
  });

  test.each(['offline', 'unconfirmed', 'unauthenticated'])(
    '%s keeps the same id and payload for a retry',
    async (kind) => {
      updateWizard({ pending });
      const on = callbacks();
      await sendPendingImport({ importWorkouts: async () => ({ ok: false, error: { kind } as never }) }, ME, on);
      expect(wizardState()).toMatchObject({ phase: 'unconfirmed', pending });
      expect(on.refused).not.toHaveBeenCalled();
    },
  );

  test.each([
    ['consent_required', 'consent'],
    ['invalid', 'rejected'],
    ['storage_unavailable', 'rejected'],
  ])('%s returns to the preview as %s', async (kind, reason) => {
    updateWizard({ pending });
    const on = callbacks();
    await sendPendingImport({ importWorkouts: async () => ({ ok: false, error: { kind } as never }) }, ME, on);
    expect(wizardState()).toMatchObject({ phase: 'editing', pending: null, result: null });
    expect(on.refused).toHaveBeenCalledExactlyOnceWith(reason);
  });
});

describe('leaving the import while it is sending', () => {
  test('the answer is kept for SCR-050 and the screen callbacks are not run', async () => {
    updateWizard({ pending });
    const on = callbacks();
    const importWorkouts = vi.fn(async () => {
      resetWizard();
      return { ok: true as const, value: { batchId: 'b' } as never };
    });
    await sendPendingImport({ importWorkouts }, ME, on);
    expect(on.stored).not.toHaveBeenCalled();
    expect(sentImportFor(ME)).toEqual({ batchId: 'b' });
  });
});
