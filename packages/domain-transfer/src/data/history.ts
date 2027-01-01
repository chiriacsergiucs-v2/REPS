// transfer past imports (F-023; PF-120): the account's import batches that still hold a live session, newest first, so
// each can be undone (transfer_undo_import, C-TR-12). Reads only, under row-level security (the caller's own rows,
// ADR-009): the batches, the rows' lineage to sessions, and `transfer_preview_undo` to drop what is already undone.
import { queryAll, readError } from '@reps/backend';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import type { ReadError } from './index.ts';
import { transferUndo, type TransferUndo } from './undo.ts';

export type PastImport = { batchId: Uuid; confirmedAt: Instant; setCount: number; sessionIds: Uuid[] };

export interface ImportHistory extends TransferUndo {
  listImports(): Promise<Result<PastImport[], ReadError>>;
}

type BatchRow = { id: Uuid; confirmed_at: Instant; imported_count: number };
type LineageRow = { batch_id: Uuid; session_id: Uuid | null };

export const importHistory: ImportHistory = {
  ...transferUndo,
  async listImports() {
    const batches = await queryAll<BatchRow>('transfer_import_batches', 'id, confirmed_at, imported_count', 'id');
    if (!batches.ok) return err(readError(batches.error));
    if (batches.value.length === 0) return ok([]);
    // `set_id` is unique on every imported row, the only rows that name a session.
    const rows = await queryAll<LineageRow>('transfer_import_rows', 'batch_id, session_id', 'set_id');
    if (!rows.ok) return err(readError(rows.error));
    const sessions = new Map<Uuid, Set<Uuid>>();
    for (const row of rows.value) {
      if (row.session_id === null) continue;
      const ids = sessions.get(row.batch_id) ?? new Set<Uuid>();
      sessions.set(row.batch_id, ids.add(row.session_id));
    }
    const all = [...sessions.values()].flatMap((ids) => [...ids]);
    if (all.length === 0) return ok([]);
    const preview = await transferUndo.previewUndo(all);
    if (!preview.ok) return preview;
    const live = new Set([...preview.value.removable, ...preview.value.protectedSessions].map((s) => s.sessionId));
    return ok(
      batches.value
        .map((b) => ({
          batchId: b.id,
          confirmedAt: b.confirmed_at,
          setCount: b.imported_count,
          sessionIds: [...(sessions.get(b.id) ?? [])],
        }))
        .filter((b) => b.sessionIds.some((id) => live.has(id)))
        .sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt)),
    );
  },
};
