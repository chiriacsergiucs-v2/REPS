// The whole-journal export of SCR-055 (Task 908; ADR-044): the web's section on the phone, with the web's own file
// builder (formatJournalExport, C-TR-19) over exportJournal (C-TR-18) and copy table. The JSON file leaves through the
// same share hand-off as the CSV files (src/platform/files.ts). Online only; open without health consent.
import { formatJournalExport, journalIsEmpty } from '@reps/domain-transfer';
import { t, tJournal } from '@reps/i18n';
import { civilDateAt } from '@reps/shared/time';
import { AppText, Button, StatusBanner } from '@reps/ui-native';
import { useState } from 'react';
import type { TransferContext } from './shared.tsx';

type Share = (file: { fileName: string; text: string }) => Promise<boolean>;

export function JournalExportSection({ ctx, share }: { ctx: TransferContext; share: Share }) {
  const [state, setState] = useState<'idle' | 'preparing' | 'none' | 'failed' | 'done'>('idle');

  const send = async () => {
    setState('preparing');
    const found = await ctx.data.exportJournal();
    if (!found.ok) return setState('failed');
    if (journalIsEmpty(found.value)) return setState('none');
    const shared = await share(formatJournalExport(found.value, civilDateAt(ctx.now(), ctx.zone)));
    setState(shared ? 'done' : 'failed');
  };

  return (
    <>
      <AppText accessibilityRole="header" variant="title">
        {tJournal('exportJournal.title')}
      </AppText>
      <AppText>{tJournal('exportJournal.scope')}</AppText>
      {ctx.online ? null : <AppText color="muted">{t('export.needsOnline')}</AppText>}
      <Button
        label={tJournal('exportJournal.download')}
        onPress={() => void send()}
        disabled={!ctx.online || state === 'preparing'}
      />
      {state === 'preparing' ? (
        <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t('export.preparing')}
        </AppText>
      ) : null}
      {state === 'none' ? (
        <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
          {tJournal('exportJournal.none')}
        </AppText>
      ) : null}
      {state === 'failed' ? <StatusBanner tone="error" message={t('export.failed')} /> : null}
    </>
  );
}
