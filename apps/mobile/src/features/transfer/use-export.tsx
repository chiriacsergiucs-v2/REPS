// The one export cycle of SCR-055: idle, preparing, then nothing to export, failed or handed over, and the status line of
// each. The three exports supply how their file is built.
import { t } from '@reps/i18n';
import { AppText, StatusBanner } from '@reps/ui-native';
import { useCallback, useState } from 'react';

export type ExportFile = { fileName: string; text: string };
export type ExportState = 'idle' | 'preparing' | 'none' | 'failed' | 'done';

export function useExport(share: (file: ExportFile) => Promise<boolean>) {
  const [state, setState] = useState<ExportState>('idle');
  const send = async (build: () => Promise<ExportFile | 'none' | 'failed'>) => {
    setState('preparing');
    const file = await build();
    if (file === 'none' || file === 'failed') return setState(file);
    setState((await share(file)) ? 'done' : 'failed');
  };
  const reset = useCallback(() => setState('idle'), []);
  return { state, send, reset };
}

export function ExportStatus({ state, none }: { state: ExportState; none: string }) {
  if (state === 'failed') return <StatusBanner tone="error" message={t('export.failed')} />;
  if (state !== 'preparing' && state !== 'none') return null;
  return (
    <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
      {state === 'preparing' ? t('export.preparing') : none}
    </AppText>
  );
}
