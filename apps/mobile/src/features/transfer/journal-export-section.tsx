// The whole-journal export of SCR-055 (Task 908; ADR-044): the web's section on the phone, with the web's own file
// builder (formatJournalExport, C-TR-19) over exportJournal (C-TR-18) and copy table. The JSON file leaves through the
// same share hand-off as the CSV files (src/platform/files.ts). Online only; open without health consent.
import { formatJournalExport, journalIsEmpty } from '@reps/domain-transfer';
import { t, tJournal } from '@reps/i18n';
import { civilDateAt } from '@reps/shared/time';
import { AppText, Button, Card } from '@reps/ui-native';
import type { TransferContext } from './shared.tsx';
import { ExportHeading, ExportStatus, useExport } from './use-export.tsx';

type Share = (file: { fileName: string; text: string }) => Promise<boolean>;

export function JournalExportSection({ ctx, share }: { ctx: TransferContext; share: Share }) {
  const { state, send } = useExport(share);

  const build = async () => {
    const found = await ctx.data.exportJournal();
    if (!found.ok) return 'failed';
    if (journalIsEmpty(found.value)) return 'none';
    return formatJournalExport(found.value, civilDateAt(ctx.now(), ctx.zone));
  };

  return (
    <Card>
      <ExportHeading icon="file" tone="accent" title={tJournal('exportJournal.title')} />
      <AppText>{tJournal('exportJournal.scope')}</AppText>
      {ctx.online ? null : <AppText color="muted">{t('export.needsOnline')}</AppText>}
      <Button
        variant="secondary"
        icon="download"
        label={t('export.sendJournal')}
        onPress={() => void send(build)}
        disabled={!ctx.online || state === 'preparing'}
      />
      <ExportStatus state={state} none={tJournal('exportJournal.none')} />
    </Card>
  );
}
