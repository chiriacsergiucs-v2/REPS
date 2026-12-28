// The notice of a save that was resent at launch and refused by the server (D-427; web: app/RefusedSaveNotice.tsx): one
// for any number of them, above the signed-in screens until the person closes it, also after a restart. It names no
// content (QG-05).
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { Banner, useTheme } from '@reps/ui-native';
import { useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { dismissRefusedSaves, hasRefusedSaves, subscribeRefusedSaves } from '../platform/refused-saves.ts';

export function RefusedSaves({ accountId, children }: { accountId: AccountId | null; children: ReactNode }) {
  const theme = useTheme();
  const insets = useContext(SafeAreaInsetsContext);
  const held = useCallback(() => hasRefusedSaves(accountId), [accountId]);
  const shown = useSyncExternalStore(subscribeRefusedSaves, held);
  // The notice takes the top of the safe area, so the screens below it do not leave that space again.
  const below = useMemo(() => (shown && insets ? { ...insets, top: 0 } : insets), [shown, insets]);
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface100 }}>
      {shown && accountId !== null ? (
        <View
          style={{
            paddingTop: (insets?.top ?? 0) + theme.spacing.space2,
            paddingLeft: (insets?.left ?? 0) + theme.spacing.space4,
            paddingRight: (insets?.right ?? 0) + theme.spacing.space4,
          }}
        >
          <Banner
            tone="error"
            text={t('save.refused')}
            dismiss={{ label: t('action.close'), onPress: () => void dismissRefusedSaves(accountId) }}
          />
        </View>
      ) : null}
      <SafeAreaInsetsContext.Provider value={below}>
        <View style={{ flex: 1 }}>{children}</View>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}
