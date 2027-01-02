// SCR-033 Sharing with a trainer and SCR-034 its confirmation (F-021, F-002; D-322, BR-024, RV3-011). Each category shows
// the server-confirmed state only: after confirming, the row says "Modificare cerută" until the server answers, then the
// confirmed value is refetched; a failure shows the previous confirmed state with "Modificarea nu a fost aplicată — încearcă
// din nou"; a stale version refetches and says so, sending nothing again. The trainer's next read is decided by the
// database at that request. Same states as apps/web/src/domains/consent/ui/SharingScreen.tsx.
import { CATEGORIES, consentData, type Category, type GrantState } from '@reps/domain-consent';
import { t, formatDateTime } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import {
  AppText,
  BackControl,
  Button,
  ConfirmDialog,
  OfflineBanner,
  Screen,
  StatusBanner,
  useTheme,
  Card,
  HeroImage,
  Icon,
  List,
  ListRow,
} from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useOnline } from '../../platform/network.ts';
import { useAccount } from '../../session/session.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { useLoad } from '../useLoad.ts';
import { categoryName, stateName } from './format.ts';
import { LoadingLine } from '../ui.tsx';

// `unconfirmed` keeps the state asked for, so that a reload that shows it applied clears the mark for good.
type RowState = 'idle' | 'requested' | 'failed' | 'offline' | { unconfirmed: GrantState };
type Pending = { category: Category; to: GrantState };

const CONFIRM = {
  workouts: { shared: 'sharing.confirmShareWorkouts', not_shared: 'sharing.confirmRevokeWorkouts' },
  nutrition: { shared: 'sharing.confirmShareFood', not_shared: 'sharing.confirmRevokeFood' },
} as const satisfies Record<Category, Record<GrantState, string>>;

const say = (category: Category, text: string) =>
  AccessibilityInfo.announceForAccessibility([categoryName(category), text].join(': '));

const actionLabel = (to: GrantState) => (to === 'shared' ? t('sharing.share') : t('sharing.revoke'));

export function SharingScreen({ relationshipId }: { relationshipId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const online = useOnline();
  const account = useAccount();
  const [connection, reloadConnection] = useLoad(
    useCallback(() => consentData.getConnection({ relationshipId }), [relationshipId]),
  );
  const [history, reloadHistory] = useLoad(
    useCallback(() => consentData.getGrantHistory({ relationshipId }), [relationshipId]),
  );
  const [rows, setRows] = useState<Record<Category, RowState>>({ workouts: 'idle', nutrition: 'idle' });
  const [confirming, setConfirming] = useState<Pending | null>(null);
  const [stale, setStale] = useState(false);

  const back = <BackControl label={t('action.back')} onPress={() => router.back()} />;

  // A reload that shows the requested state answers the unconfirmed send: the mark is dropped, not just hidden, so a
  // later change of the grant cannot bring it back.
  if (connection.status === 'ready') {
    const applied = CATEGORIES.filter((category) => {
      const row = rows[category];
      return typeof row !== 'string' && row.unconfirmed === connection.value.grants[category].state;
    });
    if (applied.length > 0) setRows((r) => ({ ...r, ...Object.fromEntries(applied.map((c) => [c, 'idle'])) }));
  }

  if (connection.status === 'loading') {
    return (
      <Screen>
        {back}
        <LoadingLine />
      </Screen>
    );
  }
  if (connection.status === 'error') {
    return (
      <Screen>
        {back}
        {connection.error.kind === 'not_found' ? (
          <AppText variant="title">{t('notFound.title')}</AppText>
        ) : (
          <RetryBlock onRetry={reloadConnection} error={connection.error} />
        )}
      </Screen>
    );
  }
  const c = connection.value;
  if (c.myPosition !== 'client') {
    // Only the owning client changes grants (AC-F002-04; the server refuses the trainer anyway).
    return (
      <Screen>
        {back}
        <AppText variant="title">{t('notFound.title')}</AppText>
      </Screen>
    );
  }
  const trainer = c.trainerName ?? c.trainerEmail;

  const send = async ({ category, to }: Pending) => {
    setConfirming(null);
    setStale(false);
    if (!online) {
      setRows((r) => ({ ...r, [category]: 'offline' }));
      return;
    }
    setRows((r) => ({ ...r, [category]: 'requested' }));
    say(category, t('sharing.requested'));
    // The operation id is kept until a definitive answer (`runWithPending`, BR-019); the base version is part of the
    // intent, so sharing again after a later change is a new command.
    const input = {
      relationshipId: c.relationshipId as Uuid,
      category,
      state: to,
      baseVersion: c.grants[category].version,
    };
    const result = await runWithPending(
      pendingKey(account.id, 'consent_change_grant', relationshipId, category),
      input,
      (operationId) => consentData.changeGrant(input, { operationId, accountId: account.id }),
    );
    if (result.ok) {
      say(category, stateName(to));
      setRows((r) => ({ ...r, [category]: 'idle' }));
    } else if (result.error.kind === 'stale_revision') {
      setRows((r) => ({ ...r, [category]: 'idle' }));
      setStale(true);
    } else {
      const kind = result.error.kind;
      // An unanswered change may still be applied (a revoke is also recorded and resent, D-427), so it is not called
      // "not applied".
      const next: RowState = kind === 'offline' ? 'offline' : kind === 'unconfirmed' ? { unconfirmed: to } : 'failed';
      setRows((r) => ({ ...r, [category]: next }));
    }
    reloadConnection();
    reloadHistory();
  };

  return (
    <Screen scroll>
      {back}
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <View style={{ alignItems: 'center', gap: theme.spacing.space2 }}>
        <HeroImage art="partajare-cu-antrenorul" variant="thumb" />
        <AppText variant="title" align="center">
          {t('sharing.title', { trainer })}
        </AppText>
        <AppText color="muted" align="center">
          {t('inv.identity', { trainer, email: c.trainerEmail })}
        </AppText>
      </View>
      {stale ? <StatusBanner tone="error" message={t('sharing.stale')} /> : null}
      <AppText accessibilityRole="header" size={18}>
        {t('sharing.confirmedLabel')}
      </AppText>
      {CATEGORIES.map((category) => {
        const confirmed = c.grants[category].state;
        const to: GrantState = confirmed === 'shared' ? 'not_shared' : 'shared';
        const row = rows[category];
        const state = typeof row === 'string' ? row : 'unconfirmed';
        const tone = category === 'workouts' ? theme.colors.brand : theme.colors.fresh;
        return (
          <Card key={category}>
            <View accessible style={{ flexDirection: 'row', gap: theme.spacing.space4 }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: `${tone}24`,
                }}
              >
                <Icon name={category === 'workouts' ? 'dumbbell' : 'utensils'} color={tone} />
              </View>
              <View style={{ flex: 1, gap: theme.spacing.space1 }}>
                <AppText weight="700">{categoryName(category)}</AppText>
                <AppText variant="caption" color="brand" weight="600">
                  {state === 'requested' ? t('sharing.requested') : stateName(confirmed)}
                </AppText>
                {state === 'requested' ? null : (
                  <AppText color="muted">{t(CONFIRM[category][confirmed], { trainer })}</AppText>
                )}
              </View>
            </View>
            {/* Kept while the change is requested, so screen-reader focus is not lost. */}
            <Button
              label={actionLabel(to)}
              accessibilityLabel={t('a11y.itemAction', { action: actionLabel(to), item: categoryName(category) })}
              variant={to === 'shared' ? 'primary' : 'secondary'}
              disabled={state === 'requested'}
              onPress={() => setConfirming({ category, to })}
            />
            {state === 'unconfirmed' ? <StatusBanner message={t('state.unconfirmed')} /> : null}
            {state === 'failed' ? <StatusBanner tone="error" message={t('sharing.failed')} /> : null}
            {state === 'offline' ? <StatusBanner tone="error" message={t('error.offlineWrite')} /> : null}
          </Card>
        );
      })}
      <AppText variant="caption" color="muted" align="center">
        {t('sharing.endHint')}
      </AppText>
      <AppText accessibilityRole="header" size={18}>
        {t('sharing.history')}
      </AppText>
      {history.status === 'loading' ? <LoadingLine /> : null}
      {history.status === 'error' ? <RetryBlock onRetry={reloadHistory} error={history.error} /> : null}
      {history.status === 'ready' && history.value.length === 0 ? <AppText>{t('sharing.noHistory')}</AppText> : null}
      {history.status === 'ready' ? (
        <List>
          {history.value.map((v) => (
            <ListRow
              key={v.id}
              icon="history"
              title={t('sharing.historyRow', {
                datetime: formatDateTime(v.changedAt),
                category: categoryName(v.category),
                state: stateName(v.state),
              })}
            />
          ))}
        </List>
      ) : null}
      <ConfirmDialog
        open={confirming !== null}
        title={confirming ? t(CONFIRM[confirming.category][confirming.to], { trainer }) : ''}
        confirmLabel={confirming ? actionLabel(confirming.to) : ''}
        cancelLabel={t('action.cancel')}
        tone={confirming?.to === 'not_shared' ? 'danger' : 'neutral'}
        onConfirm={() => {
          if (confirming) void send(confirming);
        }}
        onCancel={() => setConfirming(null)}
      />
    </Screen>
  );
}
