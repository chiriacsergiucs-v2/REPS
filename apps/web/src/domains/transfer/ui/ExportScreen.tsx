// SCR-055 Export workouts, CSV (F-060, WP-061; screens.md). The scope and the "leaves Reps" notice are shown before the
// download (AC-F060-02). The server returns only the caller's own rows (C-TR-07, AC-F060-03); the file is built on the
// device. The base format is the comma variant of docs/flow-10/owner-decisions.md, decided
// 2026-12-14 (OPEN-312, D-476; model/export-csv.ts, EXPORT_FORMAT). Online only. Moved from src/domains/strength (G-038); unchanged
// behaviour (the root class is now `export`, with the same rules in transfer.css).
import { lazy, Suspense, useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { civilDateAt } from '@reps/shared/time';
import { Button } from '../../../ui-kit/index.ts';
import { formatExportCsv, type ExportHeaders } from '@reps/domain-transfer/model';
import type { SaveFile, TransferContext } from './shared.tsx';
import './transfer.css';

// Task 98: the food section is its own chunk (start bundle budget, QG-18, D-481).
const FoodExportSection = lazy(() => import('./FoodExportSection.tsx'));

const exportHeaders = (): ExportHeaders => ({
  sessionId: t('export.col.sessionId'),
  workoutDate: t('export.col.workoutDate'),
  exercise: t('export.col.exercise'),
  setOrder: t('export.col.setOrder'),
  load: t('export.col.load'),
  unit: t('export.col.unit'),
  reps: t('export.col.reps'),
});

export type { SaveFile };

const browserSave: SaveFile = ({ fileName, text }) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  // Revoked later, as the summary picture does (routes/summary-picture.ts): Safari and iOS read the URL after click().
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

export function ExportScreen({ ctx, save = browserSave }: { ctx: TransferContext; save?: SaveFile }): ReactElement {
  const [state, setState] = useState<'checking' | 'idle' | 'preparing' | 'none' | 'failed' | 'done'>('checking');

  // UIAC-SCR055-02: with no confirmed session there is nothing to download (a read, not an export event).
  useEffect(() => {
    let live = true;
    void ctx.data.listSessions(null, null, 1).then((r) => {
      if (live) setState(r.ok && r.value.length === 0 ? 'none' : 'idle');
    });
    return () => {
      live = false;
    };
  }, [ctx.data]);

  const download = async () => {
    setState('preparing');
    const rows = await ctx.data.exportWorkouts();
    if (!rows.ok) return setState('failed');
    if (rows.value.length === 0) return setState('none');
    save(formatExportCsv(rows.value, exportHeaders(), civilDateAt(ctx.now(), ctx.zone)));
    setState('done');
  };

  return (
    <section className="export">
      <h1 tabIndex={-1} className="screen__title">
        {t('export.title')}
      </h1>
      <p>{t('export.scope')}</p>
      <p>{t('export.leaves')}</p>
      {state === 'none' || state === 'checking' ? null : (
        <Button
          variant="primary"
          busy={state === 'preparing'}
          onPress={() => void download()}
          {...(ctx.online ? {} : { blockedReason: t('export.needsOnline') })}
        >
          {t('export.download')}
        </Button>
      )}
      <div role="status">
        {state === 'preparing' ? <p>{t('export.preparing')}</p> : null}
        {state === 'none' ? <p>{t('export.none')}</p> : null}
      </div>
      {state === 'failed' ? (
        <p className="field__error" role="alert">
          {t('export.failed')}
        </p>
      ) : null}
      <Suspense fallback={null}>
        <FoodExportSection ctx={ctx} save={save} />
      </Suspense>
    </section>
  );
}
