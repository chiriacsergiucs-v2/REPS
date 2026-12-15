// SCR-055 Export workouts, CSV (F-060, WP-061; screens.md). The scope and the "leaves Ritm" notice are shown before the
// download (AC-F060-02). The server returns only the caller's own rows (C-TR-07, AC-F060-03); the file is built on the
// device. The base format is the comma variant of docs/flow-10/owner-decisions.md, decided
// 2026-12-14 (OPEN-312, D-476; model/export-csv.ts, EXPORT_FORMAT). Online only. Moved from src/domains/strength (G-038); unchanged
// behaviour (the root class is now `export`, with the same rules in transfer.css).
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { civilDateAt, parseCivilDate } from '../../../shared/time.ts';
import { Button, TextField } from '../../../ui-kit/index.ts';
import {
  FOOD_EXPORT_COLUMNS,
  formatExportCsv,
  formatFoodExportCsv,
  type ExportHeaders,
  type FoodExportHeaders,
} from '../model/index.ts';
import type { TransferContext } from './shared.tsx';

export const exportHeaders = (): ExportHeaders => ({
  sessionId: t('export.col.sessionId'),
  workoutDate: t('export.col.workoutDate'),
  exercise: t('export.col.exercise'),
  setOrder: t('export.col.setOrder'),
  load: t('export.col.load'),
  unit: t('export.col.unit'),
  reps: t('export.col.reps'),
});

export const foodExportHeaders = (): FoodExportHeaders =>
  Object.fromEntries(FOOD_EXPORT_COLUMNS.map((c) => [c, t(`exportFood.col.${c}`)])) as FoodExportHeaders;

/** Hands the file to the browser (a download link; no network request). */
export type SaveFile = (file: { fileName: string; text: string }) => void;

export const browserSave: SaveFile = ({ fileName, text }) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
};

export function ExportScreen({ ctx, save = browserSave }: { ctx: TransferContext; save?: SaveFile }): ReactElement {
  const [state, setState] = useState<'checking' | 'idle' | 'preparing' | 'none' | 'failed' | 'done'>('checking');

  // UIAC-SCR055-02: with no confirmed session there is nothing to download (a read, not an export event).
  useEffect(() => {
    let live = true;
    void ctx.data.listSessions(null, null).then((r) => {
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
      <FoodExportSection ctx={ctx} save={save} />
    </section>
  );
}

/** Task 98 (Epic 142, PF-049): the food export with a date range; the file is built on the device (C-TR-10, C-TR-11). */
function FoodExportSection({ ctx, save }: { ctx: TransferContext; save: SaveFile }): ReactElement {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [state, setState] = useState<'idle' | 'preparing' | 'none' | 'failed' | 'done'>('idle');
  const start = parseCivilDate(from);
  const end = parseCivilDate(to);
  const blocked =
    !start.ok || !end.ok
      ? t('exportFood.rangeRequired')
      : end.value < start.value
        ? t('exportFood.rangeInvalid')
        : undefined;

  const download = async () => {
    if (!start.ok || !end.ok) return;
    setState('preparing');
    const found = await ctx.data.exportFood(start.value, end.value);
    if (!found.ok) return setState('failed');
    // An empty range is the empty-history message and no file (AC 2).
    if (found.value.entries.length === 0) return setState('none');
    save(formatFoodExportCsv(found.value, foodExportHeaders(), civilDateAt(ctx.now(), ctx.zone)));
    setState('done');
  };

  const reason = !ctx.online ? t('export.needsOnline') : blocked;
  return (
    <section className="export__food" aria-labelledby="export-food-title">
      <h2 id="export-food-title">{t('exportFood.title')}</h2>
      <p>{t('exportFood.scope')}</p>
      <p>{t('export.leaves')}</p>
      <TextField label={t('exportFood.from')} type="date" value={from} onChange={setFrom} />
      <TextField label={t('exportFood.to')} type="date" value={to} onChange={setTo} />
      <Button
        variant="primary"
        busy={state === 'preparing'}
        onPress={() => void download()}
        {...(reason ? { blockedReason: reason } : {})}
      >
        {t('export.download')}
      </Button>
      <div role="status">
        {state === 'preparing' ? <p>{t('export.preparing')}</p> : null}
        {state === 'none' ? <p>{t('exportFood.none')}</p> : null}
      </div>
      {state === 'failed' ? (
        <p className="field__error" role="alert">
          {t('export.failed')}
        </p>
      ) : null}
    </section>
  );
}
