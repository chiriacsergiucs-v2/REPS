// SCR-137 What is shared with each trainer (web: consent/ui/SharingOverviewScreen.tsx; Task 1040, F-064): the
// server-confirmed grants per trainer and category, with a link to the screen where each is changed. Read only.
import { CATEGORIES, sharingOverviewData, type RecipientGrant } from '@reps/domain-consent';
import { formatDateTime, t } from '@reps/i18n';
import { tS5 } from '@reps/i18n/screens-s5';
import { AppText, BackControl, Button, Card, HeroImage, Screen, useTheme } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine, useAccountGuard } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { categoryName, stateName } from './format.ts';

const BOUNDS = [
  ['entriesFrom', 'overview.entriesFrom'],
  ['entriesUntil', 'overview.entriesUntil'],
  ['accessFrom', 'overview.accessFrom'],
  ['accessUntil', 'overview.accessUntil'],
] as const;

function windowText(grant: RecipientGrant): string {
  const bounds = BOUNDS.flatMap(([field, key]) => {
    const value = grant[field];
    return value === null ? [] : [tS5(key, { datetime: formatDateTime(value) })];
  });
  return bounds.length > 0 ? bounds.join(' · ') : tS5('overview.wholeHistory');
}

export function SharingOverviewScreen() {
  const guard = useAccountGuard();
  const router = useRouter();
  const theme = useTheme();
  const [grants, reload] = useLoad(useCallback(() => sharingOverviewData.listSharingByRecipient(), []));
  if ('redirect' in guard) return guard.redirect;
  const byTrainer = new Map<string, RecipientGrant[]>();
  if (grants.status === 'ready') {
    for (const g of grants.value) byTrainer.set(g.relationshipId, [...(byTrainer.get(g.relationshipId) ?? []), g]);
  }
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <HeroImage art="ce-partajezi" variant="banner" />
      <AppText accessibilityRole="header" variant="title">
        {tS5('overview.title')}
      </AppText>
      <AppText color="muted">{tS5('overview.intro')}</AppText>
      {grants.status === 'loading' ? <LoadingLine /> : null}
      {grants.status === 'error' ? <RetryBlock onRetry={reload} error={grants.error} /> : null}
      {grants.status === 'ready' && byTrainer.size === 0 ? <AppText>{tS5('overview.empty')}</AppText> : null}
      {[...byTrainer].map(([relationshipId, rows]) => {
        const trainer = rows[0]?.trainerName ?? tS5('overview.unnamed');
        return (
          <Card key={relationshipId}>
            <AppText accessibilityRole="header">{trainer}</AppText>
            {CATEGORIES.flatMap((category) => rows.filter((g) => g.category === category)).map((g, index) => (
              <View
                key={g.category}
                style={{
                  gap: theme.spacing.space2,
                  paddingVertical: theme.spacing.space2,
                  borderTopWidth: index > 0 ? 1 : 0,
                  borderTopColor: theme.colors.cardBorder,
                }}
              >
                <AppText>{categoryName(g.category)}</AppText>
                <AppText>{stateName(g.state)}</AppText>
                {g.state === 'shared' ? (
                  <AppText variant="caption" color="muted">
                    {windowText(g)}
                  </AppText>
                ) : null}
                <AppText variant="caption" color="muted">
                  {tS5('overview.changedAt', { datetime: formatDateTime(g.changedAt) })}
                </AppText>
              </View>
            ))}
            <Button
              variant="secondary"
              label={tS5('overview.change', { trainer })}
              onPress={() => router.push(`/sharing/${relationshipId}`)}
            />
          </Card>
        );
      })}
    </Screen>
  );
}
