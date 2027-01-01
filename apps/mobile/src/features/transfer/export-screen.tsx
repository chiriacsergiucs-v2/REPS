// Export workouts, CSV (SCR-055, F-060, WP-061; native). The scope and the "leaves Reps" notice are shown before the file is
// handed over (AC-F060-02). The server returns only the caller's own rows (C-TR-07, AC-F060-03); the file is built on the
// device by formatExportCsv (the web's code). It leaves as a .csv file named by formatExportCsv through the system share
// sheet (src/platform/files.ts: expo-file-system writes it, expo-sharing hands it over; Task 740, Question 760), not as
// text. Online only. The food export (C-TR-10, C-TR-11) follows the workout export on the same screen
// (food-export-section.tsx, Task 741) and leaves the same way.
import { formatExportCsv } from '@reps/domain-transfer';
import { useRouter } from 'expo-router';
import { exportHeaders } from '@reps/app-core/transfer';
import { t } from '@reps/i18n';
import { civilDateAt } from '@reps/shared/time';
import { AppText, BackControl, Button, Screen, Card, HeroImage, useTheme } from '@reps/ui-native';
import { View } from 'react-native';
import { shareCsvFile } from '../../platform/files.ts';
import { FoodExportSection } from './food-export-section.tsx';
import { JournalExportSection } from './journal-export-section.tsx';
import { IconBadge, useTransferContext, type TransferContext } from './shared.tsx';
import { ExportStatus, useExport } from './use-export.tsx';

export function ExportScreen() {
  const host = useTransferContext();
  if ('redirect' in host) return host.redirect;
  return <ExportStep ctx={host.ctx} />;
}

function ExportStep({ ctx }: { ctx: TransferContext }) {
  const router = useRouter();
  const theme = useTheme();
  const { state, send } = useExport(shareCsvFile);

  // UIAC-SCR055-02: the export itself answers "none". No journal read comes first: without consent it would answer empty
  // and hide the export, which stays open (ADR-044).
  const build = async () => {
    const rows = await ctx.data.exportWorkouts();
    if (!rows.ok) return 'failed';
    if (rows.value.length === 0) return 'none';
    return formatExportCsv(rows.value, exportHeaders(), civilDateAt(ctx.now(), ctx.zone));
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <View style={{ alignItems: 'center', gap: theme.spacing.space2 }}>
        <HeroImage art="export-csv" variant="thumb" />
        <AppText accessibilityRole="header" variant="title" align="center">
          {t('export.title')}
        </AppText>
      </View>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.space2 }}>
          <IconBadge name="dumbbell" />
          <View style={{ flex: 1, gap: theme.spacing.space2 }}>
            <AppText>{t('export.scope')}</AppText>
            <AppText variant="caption" color="muted">
              {t('export.leaves')}
            </AppText>
          </View>
        </View>
        {state === 'none' ? null : (
          <>
            {ctx.online ? null : <AppText color="muted">{t('export.needsOnline')}</AppText>}
            <Button
              icon="download"
              label={t('export.send')}
              onPress={() => void send(build)}
              disabled={!ctx.online || state === 'preparing'}
            />
          </>
        )}
        <ExportStatus state={state} none={t('export.none')} />
      </Card>
      <FoodExportSection ctx={ctx} share={shareCsvFile} />
      <JournalExportSection ctx={ctx} share={shareCsvFile} />
    </Screen>
  );
}
