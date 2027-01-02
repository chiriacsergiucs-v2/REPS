// SCR-055 Export workouts, CSV (F-060, WP-061; screens.md). The scope and the "leaves Reps" notice are shown before the
// download (AC-F060-02). The server returns only the caller's own rows (C-TR-07, AC-F060-03); the file is built on the
// device. The base format is the comma variant of docs/flow-10/owner-decisions.md, decided
// 2026-12-14 (OPEN-312, D-476; model/export-csv.ts, EXPORT_FORMAT). Online only. Moved from src/domains/strength (G-038); unchanged
// behaviour (the root class is now `export`, with the same rules in transfer.css).
import { useRef, useState, type ReactElement } from 'react';
import { exportHeaders } from '@reps/app-core/transfer';
import { t } from '@reps/i18n';
import { civilDateAt } from '@reps/shared/time';
import { Button, Icon, lazySection, useDocumentTitle, useFocusWhenLost, HeroImage } from '../../../ui-kit/index.ts';
import { formatExportCsv } from '@reps/domain-transfer/model';
import type { SaveFile, TransferContext } from './shared.tsx';
import './transfer.css';

// Task 98: the food section is its own chunk (start bundle budget, QG-18, D-481).
const FoodExportSection = lazySection(() => import('./FoodExportSection.tsx').then((m) => m.default));
const JournalExportSection = lazySection(() => import('./JournalExportSection.tsx').then((m) => m.default));

export type { SaveFile };

const browserSave: SaveFile = ({ fileName, text }) => {
  const type = fileName.endsWith('.json') ? 'application/json' : 'text/csv;charset=utf-8';
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  // Revoked later, as the summary picture does (routes/summary-picture.ts): Safari and iOS read the URL after click().
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

export function ExportScreen({ ctx, save = browserSave }: { ctx: TransferContext; save?: SaveFile }): ReactElement {
  const [state, setState] = useState<'idle' | 'preparing' | 'none' | 'failed' | 'done'>('idle');
  useDocumentTitle(t('export.title'));
  // "none" removes the pressed button: its message takes the focus.
  const status = useRef<HTMLDivElement>(null);
  useFocusWhenLost(state, () => status.current);

  // UIAC-SCR055-02: the export itself answers "none". No journal read comes first: without consent it would answer empty
  // and hide the export, which stays open (ADR-044).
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
      <div className="screen-header screen-header--stacked export__head">
        <HeroImage art="export-csv" variant="thumb" />
        <h1 tabIndex={-1} className="screen__title">
          {t('export.title')}
        </h1>
      </div>
      <section className="card" aria-labelledby="export-workouts-title">
        <h2 id="export-workouts-title" className="visually-hidden">
          {t('export.workouts.title')}
        </h2>
        <div className="export__scope">
          <span className="import__badge">
            <Icon name="dumbbell" />
          </span>
          <div>
            <p>{t('export.scope')}</p>
            <p className="export__leaves">{t('export.leaves')}</p>
          </div>
        </div>
        {state === 'none' ? null : (
          <Button
            variant="primary"
            icon="download"
            busy={state === 'preparing'}
            onPress={() => void download()}
            {...(ctx.online ? {} : { blockedReason: t('export.needsOnline') })}
          >
            {t('export.download')}
          </Button>
        )}
        <div ref={status} role="status" tabIndex={-1}>
          {state === 'preparing' ? <p>{t('export.preparing')}</p> : null}
          {state === 'none' ? <p>{t('export.none')}</p> : null}
          {state === 'done' ? <p>{t('export.downloaded')}</p> : null}
        </div>
        {state === 'failed' ? (
          <p className="field__error" role="alert">
            {t('export.failed')}
          </p>
        ) : null}
      </section>
      <FoodExportSection ctx={ctx} save={save} />
      <JournalExportSection ctx={ctx} save={save} />
    </section>
  );
}
