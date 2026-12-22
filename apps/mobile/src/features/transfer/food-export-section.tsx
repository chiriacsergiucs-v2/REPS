// The food export of SCR-055 (F-060 family; Task 98 on the web, Task 741 here): a date range and the food journal as CSV,
// built on the device by formatFoodExportCsv (C-TR-11) over exportFood (C-TR-10), the web's own code and copy table, so the
// CSV equals the web's for the same entries. An empty range shows the empty-history message and hands over no file. Same
// share hand-off (a .csv file named by formatFoodExportCsv, src/platform/files.ts, Task 740) and online rule as the
// workout export. The dates are picked in the native date picker (DateField, Question 763); the range rule
// (both dates, start ≤ end) stays the domain's message.
import { FOOD_EXPORT_COLUMNS, formatFoodExportCsv, type FoodExportHeaders } from '@reps/domain-transfer';
import { t, tFood } from '@reps/i18n';
import { civilDateAt, parseCivilDate } from '@reps/shared/time';
import { AppText, Button, StatusBanner } from '@reps/ui-native';
import { useState } from 'react';
import { DateField } from '../DateField.tsx';
import type { TransferContext } from './shared.tsx';

export const foodExportHeaders = (): FoodExportHeaders =>
  Object.fromEntries(FOOD_EXPORT_COLUMNS.map((c) => [c, tFood(`exportFood.col.${c}`)])) as FoodExportHeaders;

type Share = (file: { fileName: string; text: string }) => Promise<boolean>;

export function FoodExportSection({ ctx, share }: { ctx: TransferContext; share: Share }) {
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

  const send = async () => {
    if (!start.ok || !end.ok) return;
    setState('preparing');
    const found = await ctx.data.exportFood(start.value, end.value);
    if (!found.ok) return setState('failed');
    // An empty range is the empty-history message and no file (AC 2).
    if (found.value.entries.length === 0) return setState('none');
    const shared = await share(formatFoodExportCsv(found.value, foodExportHeaders(), civilDateAt(ctx.now(), ctx.zone)));
    setState(shared ? 'done' : 'failed');
  };

  const today = civilDateAt(ctx.now(), ctx.zone);
  const reason = !ctx.online ? t('export.needsOnline') : blocked;
  return (
    <>
      <AppText accessibilityRole="header" variant="title">
        {tFood('exportFood.title')}
      </AppText>
      <AppText>{tFood('exportFood.scope')}</AppText>
      <DateField label={tFood('exportFood.from')} initial={today} value={from} onChange={setFrom} />
      <DateField label={tFood('exportFood.to')} initial={from || today} value={to} onChange={setTo} />
      {reason ? <AppText color="muted">{reason}</AppText> : null}
      <Button
        label={tFood('exportFood.download')}
        onPress={() => void send()}
        disabled={reason !== undefined || state === 'preparing'}
      />
      {state === 'preparing' ? (
        <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t('export.preparing')}
        </AppText>
      ) : null}
      {state === 'none' ? (
        <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
          {tFood('exportFood.none')}
        </AppText>
      ) : null}
      {state === 'failed' ? <StatusBanner tone="error" message={t('export.failed')} /> : null}
    </>
  );
}
