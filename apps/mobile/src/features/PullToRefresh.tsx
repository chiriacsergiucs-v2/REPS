// The pull-to-refresh of a main list. Android's ScrollView clones this element and passes it the style and the list, so
// every prop it is given goes on to the RefreshControl.
import { useScreenPadding, useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { RefreshControl, type RefreshControlProps } from 'react-native';

/** `onRefresh` settles when the list's reads have answered; the spinner stays until then. */
export function PullToRefresh({
  onRefresh,
  ...injected
}: Omit<RefreshControlProps, 'refreshing' | 'onRefresh'> & { onRefresh: () => Promise<unknown> }) {
  const theme = useTheme();
  const padding = useScreenPadding();
  const [refreshing, setRefreshing] = useState(false);
  return (
    <RefreshControl
      {...injected}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void onRefresh().finally(() => setRefreshing(false));
      }}
      // Below the transparent top bar.
      progressViewOffset={padding.paddingTop}
      tintColor={theme.colors.muted}
      colors={[theme.colors.brand]}
      progressBackgroundColor={theme.colors.surface200}
    />
  );
}
