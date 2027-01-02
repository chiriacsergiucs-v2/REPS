// SCR-055 food export section (Task 98, Epic 142 PF-049): a date range and a download of the food journal as CSV, built on
// the device by formatFoodExportCsv (C-TR-11) over exportFood (C-TR-10). Its own chunk (QG-18, D-481). An empty range
// shows the empty-history message and writes no file. Same save hand-off and online rule as the workout export.
import { useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tFood } from '@reps/i18n/export-food';
import { civilDateAt, parseCivilDate } from '@reps/shared/time';
import { Button, Icon, TextField } from '../../../ui-kit/index.ts';
import { FOOD_EXPORT_COLUMNS, formatFoodExportCsv, type FoodExportHeaders } from '@reps/domain-transfer/model';
import type { SaveFile, TransferContext } from './shared.tsx';
import './transfer.css';

export const foodExportHeaders = (): FoodExportHeaders =>
  Object.fromEntries(FOOD_EXPORT_COLUMNS.map((c) => [c, tFood(`exportFood.col.${c}`)])) as FoodExportHeaders;

/** Task 98 (Epic 142, PF-049): the food export with a date range; the file is built on the device (C-TR-10, C-TR-11). */
export default function FoodExportSection({ ctx, save }: { ctx: TransferContext; save: SaveFile }): ReactElement {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [state, setState] = useState<'idle' | 'preparing' | 'none' | 'failed' | 'done'>('idle');
  const start = parseCivilDate(from);
  const end = parseCivilDate(to);
  const blocked =
    !start.ok || !end.ok
      ? tFood('exportFood.rangeRequired')
      : end.value < start.value
        ? tFood('exportFood.rangeInvalid')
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
    <section className="card export__food" aria-labelledby="export-food-title">
      <h2 id="export-food-title" className="export__title">
        <span className="import__badge import__badge--fresh">
          <Icon name="utensils" />
        </span>
        {tFood('exportFood.title')}
      </h2>
      <p>{tFood('exportFood.scope')}</p>
      <div className="export__range">
        <TextField label={tFood('exportFood.from')} type="date" value={from} onChange={setFrom} />
        <TextField label={tFood('exportFood.to')} type="date" value={to} onChange={setTo} />
      </div>
      <Button
        variant="secondary"
        icon="download"
        busy={state === 'preparing'}
        onPress={() => void download()}
        {...(reason ? { blockedReason: reason } : {})}
      >
        {tFood('exportFood.download')}
      </Button>
      <div role="status">
        {state === 'preparing' ? <p>{t('export.preparing')}</p> : null}
        {state === 'none' ? <p>{tFood('exportFood.none')}</p> : null}
        {state === 'done' ? <p>{t('export.downloaded')}</p> : null}
      </div>
      {state === 'failed' ? (
        <p className="field__error" role="alert">
          {t('export.failed')}
        </p>
      ) : null}
    </section>
  );
}
