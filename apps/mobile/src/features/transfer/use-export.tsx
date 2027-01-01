// The one export cycle of SCR-055: idle, preparing, then nothing to export, failed or handed over, and the status line of
// each. The three exports supply how their file is built.
import { t } from '@reps/i18n';
import { AppText, StatusBanner, useTheme, type IconName } from '@reps/ui-native';
import { View } from 'react-native';
import { IconBadge } from './shared.tsx';
import { useCallback, useRef, useState } from 'react';

export type ExportFile = { fileName: string; text: string };
export type ExportState = 'idle' | 'preparing' | 'none' | 'failed' | 'done';

export function useExport(share: (file: ExportFile) => Promise<boolean>) {
  const [state, setState] = useState<ExportState>('idle');
  // A reset drops the run in flight: its file answers the old input, so it is neither shared nor reported.
  const run = useRef(0);
  const send = async (build: () => Promise<ExportFile | 'none' | 'failed'>) => {
    const current = ++run.current;
    setState('preparing');
    const file = await build();
    if (current !== run.current) return;
    if (file === 'none' || file === 'failed') return setState(file);
    const shared = await share(file);
    if (current === run.current) setState(shared ? 'done' : 'failed');
  };
  const reset = useCallback(() => {
    run.current += 1;
    setState('idle');
  }, []);
  return { state, send, reset };
}

/** An export card's drawn head: its glyph in a circle beside the title. */
export function ExportHeading({ icon, tone, title }: { icon: IconName; tone: 'fresh' | 'accent'; title: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
      <IconBadge name={icon} tone={tone} />
      <View style={{ flex: 1 }}>
        <AppText accessibilityRole="header" size={18}>
          {title}
        </AppText>
      </View>
    </View>
  );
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
