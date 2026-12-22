// Export workouts, CSV (SCR-055, F-060, WP-061; native). The scope and the "leaves Reps" notice are shown before the file is
// handed over (AC-F060-02). The server returns only the caller's own rows (C-TR-07, AC-F060-03); the file is built on the
// device by formatExportCsv (the web's code). It leaves as a .csv file named by formatExportCsv through the system share
// sheet (src/platform/files.ts: expo-file-system writes it, expo-sharing hands it over; Task 740, Question 760), not as
// text. Online only. The food export (C-TR-10, C-TR-11) follows the workout export on the same screen
// (food-export-section.tsx, Task 741) and leaves the same way.
import { formatExportCsv, type ExportHeaders } from '@reps/domain-transfer';
import { useRouter } from 'expo-router';
import { t } from '@reps/i18n';
import { civilDateAt } from '@reps/shared/time';
import { AppText, Button, Screen, StatusBanner } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { shareCsvFile } from '../../platform/files.ts';
import { FoodExportSection } from './food-export-section.tsx';
import { useTransferContext, type TransferContext } from './shared.tsx';

const exportHeaders = (): ExportHeaders => ({
  sessionId: t('export.col.sessionId'),
  workoutDate: t('export.col.workoutDate'),
  exercise: t('export.col.exercise'),
  setOrder: t('export.col.setOrder'),
  load: t('export.col.load'),
  unit: t('export.col.unit'),
  reps: t('export.col.reps'),
});

export function ExportScreen() {
  const host = useTransferContext();
  if ('redirect' in host) return host.redirect;
  return <ExportStep ctx={host.ctx} />;
}

function ExportStep({ ctx }: { ctx: TransferContext }) {
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'idle' | 'preparing' | 'none' | 'failed' | 'done'>('checking');

  // UIAC-SCR055-02: with no confirmed session there is nothing to export (a read, not an export event).
  useEffect(() => {
    let live = true;
    void ctx.data.listSessions(null, null, 1).then((r) => {
      if (live) setState(r.ok && r.value.length === 0 ? 'none' : 'idle');
    });
    return () => {
      live = false;
    };
  }, [ctx.data]);

  const send = async () => {
    setState('preparing');
    const rows = await ctx.data.exportWorkouts();
    if (!rows.ok) return setState('failed');
    if (rows.value.length === 0) return setState('none');
    const shared = await shareCsvFile(formatExportCsv(rows.value, exportHeaders(), civilDateAt(ctx.now(), ctx.zone)));
    setState(shared ? 'done' : 'failed');
  };

  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={() => router.back()} />
      <AppText accessibilityRole="header" variant="title">
        {t('export.title')}
      </AppText>
      <AppText>{t('export.scope')}</AppText>
      <AppText>{t('export.leaves')}</AppText>
      {state === 'none' || state === 'checking' ? null : (
        <>
          {ctx.online ? null : <AppText color="muted">{t('export.needsOnline')}</AppText>}
          <Button
            label={t('export.send')}
            onPress={() => void send()}
            disabled={!ctx.online || state === 'preparing'}
          />
        </>
      )}
      {state === 'preparing' ? (
        <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t('export.preparing')}
        </AppText>
      ) : null}
      {state === 'none' ? (
        <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t('export.none')}
        </AppText>
      ) : null}
      {state === 'failed' ? <StatusBanner tone="error" message={t('export.failed')} /> : null}
      <FoodExportSection ctx={ctx} share={shareCsvFile} />
    </Screen>
  );
}
