// Export workouts, CSV (SCR-055, F-060, WP-061; native). The scope and the "leaves Ritm" notice are shown before the file is
// handed over (AC-F060-02). The server returns only the caller's own rows (C-TR-07, AC-F060-03); the file is built on the
// device by formatExportCsv (the web's code). It leaves through the system share sheet (React Native's `Share`, no new
// package); saving to a file needs expo-file-system and expo-sharing, which are not pinned (a follow-up task), so the share
// carries the CSV as text. Online only. The food export (C-TR-10, C-TR-11) follows the workout export on the same screen
// (food-export-section.tsx, Task 741).
import { formatExportCsv, type ExportHeaders } from '@ritm/domain-transfer';
import { t } from '@ritm/i18n';
import { civilDateAt } from '@ritm/shared/time';
import { AppText, Button, Screen, StatusBanner } from '@ritm/ui-native';
import { useEffect, useState } from 'react';
import { Share } from 'react-native';
import { logUnexpected } from '@ritm/shared/logger';
import { FoodExportSection } from './food-export-section.tsx';
import { useTransferContext, type TransferContext } from './shared.tsx';

export const exportHeaders = (): ExportHeaders => ({
  sessionId: t('export.col.sessionId'),
  workoutDate: t('export.col.workoutDate'),
  exercise: t('export.col.exercise'),
  setOrder: t('export.col.setOrder'),
  load: t('export.col.load'),
  unit: t('export.col.unit'),
  reps: t('export.col.reps'),
});

/** Hands the file to the system share sheet; the CSV travels as text. Resolves false when it could not be opened. */
async function shareFile(file: { fileName: string; text: string }): Promise<boolean> {
  try {
    await Share.share({ title: file.fileName, message: file.text });
    return true;
  } catch {
    logUnexpected({ source: 'transfer.export', code: 'share_failed' });
    return false;
  }
}

export function ExportScreen() {
  const host = useTransferContext();
  if ('redirect' in host) return host.redirect;
  return <ExportStep ctx={host.ctx} />;
}

function ExportStep({ ctx }: { ctx: TransferContext }) {
  const [state, setState] = useState<'checking' | 'idle' | 'preparing' | 'none' | 'failed' | 'done'>('checking');

  // UIAC-SCR055-02: with no confirmed session there is nothing to export (a read, not an export event).
  useEffect(() => {
    let live = true;
    void ctx.data.listSessions(null, null).then((r) => {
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
    const shared = await shareFile(formatExportCsv(rows.value, exportHeaders(), civilDateAt(ctx.now(), ctx.zone)));
    setState(shared ? 'done' : 'failed');
  };

  return (
    <Screen scroll>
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
      {state === 'preparing' ? <AppText accessibilityLiveRegion="polite">{t('export.preparing')}</AppText> : null}
      {state === 'none' ? <AppText accessibilityLiveRegion="polite">{t('export.none')}</AppText> : null}
      {state === 'failed' ? <StatusBanner tone="error" message={t('export.failed')} /> : null}
      <FoodExportSection ctx={ctx} share={shareFile} />
    </Screen>
  );
}
