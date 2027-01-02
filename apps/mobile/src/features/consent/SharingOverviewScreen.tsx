// SCR-137 What is shared with each trainer (web: consent/ui/SharingOverviewScreen.tsx; Task 1040, F-064): the
// server-confirmed grants per trainer and category, with a link to the screen where each is changed. Read only.
import { CATEGORIES, sharingOverviewData, type RecipientGrant } from '@reps/domain-consent';
import { formatDateTime, t } from '@reps/i18n';
import { tS5 } from '@reps/i18n/screens-s5';
import { AppText, BackControl, Button, Card, HeroImage, Icon, Screen, useTheme } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine, useAccountGuard } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { Avatar } from './Avatar.tsx';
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
        <View style={{ flex: 1, gap: theme.spacing.space1 }}>
          <AppText accessibilityRole="header" variant="title">
            {tS5('overview.title')}
          </AppText>
          <AppText color="muted">{tS5('overview.intro')}</AppText>
        </View>
        <HeroImage art="ce-partajezi" variant="thumb" />
      </View>
      {grants.status === 'loading' ? <LoadingLine /> : null}
      {grants.status === 'error' ? <RetryBlock onRetry={reload} error={grants.error} /> : null}
      {grants.status === 'ready' && byTrainer.size === 0 ? <AppText>{tS5('overview.empty')}</AppText> : null}
      {[...byTrainer].map(([relationshipId, rows], index) => {
        const trainer = rows[0]?.trainerName ?? tS5('overview.unnamed');
        const ordered = CATEGORIES.flatMap((category) => rows.filter((g) => g.category === category));
        // One line for the card when both categories changed at the same instant, otherwise one under each.
        const oneChange = new Set(ordered.map((g) => g.changedAt)).size === 1;
        const changed = (datetime: string) => (
          <AppText variant="caption" color="muted">
            {tS5('overview.changedAt', { datetime: formatDateTime(datetime) })}
          </AppText>
        );
        return (
          <Card key={relationshipId}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
              <Avatar name={rows[0]?.trainerName ?? null} />
              <View style={{ flex: 1, gap: theme.spacing.space1 }}>
                <AppText accessibilityRole="header" size={18}>
                  {trainer}
                </AppText>
                <AppText variant="caption" color="fresh" weight="600">
                  {tS5('overview.connected')}
                </AppText>
              </View>
            </View>
            {ordered.map((g, row) => {
              const shared = g.state === 'shared';
              // The start of access, when the grant has one, is the pill; the other bounds stay in the line below.
              const from = shared ? g.accessFrom : null;
              const window = from === null ? windowText(g) : windowText({ ...g, accessFrom: null });
              const tone = g.category === 'workouts' ? theme.colors.brand : theme.colors.fresh;
              return (
                <View
                  key={g.category}
                  style={{
                    flexDirection: 'row',
                    gap: theme.spacing.space4,
                    paddingVertical: theme.spacing.space2,
                    borderTopWidth: row === 0 ? 0 : 1,
                    borderTopColor: theme.colors.cardBorder,
                  }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: `${tone}24`,
                    }}
                  >
                    <Icon name={g.category === 'workouts' ? 'dumbbell' : 'utensils'} color={tone} />
                  </View>
                  <View style={{ flex: 1, gap: theme.spacing.space1 }}>
                    <AppText weight="700">{categoryName(g.category)}</AppText>
                    <AppText variant="caption" color="brand" weight="600">
                      {from === null
                        ? stateName(g.state)
                        : tS5('overview.accessFrom', { datetime: formatDateTime(from) })}
                    </AppText>
                    {shared && (from === null || window !== tS5('overview.wholeHistory')) ? (
                      <AppText variant="caption" color="muted">
                        {window}
                      </AppText>
                    ) : null}
                    {oneChange ? null : changed(g.changedAt)}
                  </View>
                </View>
              );
            })}
            {oneChange && ordered[0] ? changed(ordered[0].changedAt) : null}
            <Button
              variant={index === 0 ? 'primary' : 'secondary'}
              label={tS5('overview.change', { trainer })}
              onPress={() => router.push(`/sharing/${relationshipId}`)}
            />
          </Card>
        );
      })}
    </Screen>
  );
}
