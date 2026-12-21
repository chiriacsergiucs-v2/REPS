// SCR-033 Sharing with a trainer and SCR-034 its confirmation (F-021, F-002; D-322, BR-024, RV3-011). Each category shows
// the server-confirmed state only: after confirming, the row says "Modificare cerută" until the server answers, then the
// confirmed value is refetched; a failure shows the previous confirmed state with "Modificarea nu a fost aplicată — încearcă
// din nou"; a stale version refetches and says so, sending nothing again. The trainer's next read is decided by the
// database at that request. Same states as apps/web/src/domains/consent/ui/SharingScreen.tsx.
import { CATEGORIES, consentData, type Category, type GrantState } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import type { OperationId, Uuid } from '@reps/shared/ids';
import {
  AppText,
  Button,
  ConfirmDialog,
  Loading,
  OfflineBanner,
  Screen,
  StatusBanner,
  useTheme,
} from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { newOperationId } from '../../platform/commands.ts';
import { useOnline } from '../../platform/network.ts';
import { useAccount } from '../../session/session.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { useLoad } from '../useLoad.ts';
import { categoryName, formatDateTime, stateName } from './format.ts';

type RowState = 'idle' | 'requested' | 'failed' | 'offline';
type Pending = { category: Category; to: GrantState };

const CONFIRM = {
  workouts: { shared: 'sharing.confirmShareWorkouts', not_shared: 'sharing.confirmRevokeWorkouts' },
  nutrition: { shared: 'sharing.confirmShareFood', not_shared: 'sharing.confirmRevokeFood' },
} as const satisfies Record<Category, Record<GrantState, string>>;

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
  // One operation id per pending action (BR-019): a retry after an unconfirmed answer sends the same id; it is dropped
  // only after a definitive answer.
  const operationIds = useRef(new Map<string, OperationId>());

  const back = <Button label={t('action.back')} variant="secondary" onPress={() => router.back()} />;

  if (connection.status === 'loading') {
    return (
      <Screen>
        <Loading label={t('state.loading')} />
      </Screen>
    );
  }
  if (connection.status === 'error') {
    return (
      <Screen>
        {connection.error.kind === 'not_found' ? (
          <AppText variant="title">{t('notFound.title')}</AppText>
        ) : (
          <RetryBlock onRetry={reloadConnection} error={connection.error} />
        )}
        {back}
      </Screen>
    );
  }
  const c = connection.value;
  if (c.myPosition !== 'client') {
    // Only the owning client changes grants (AC-F002-04; the server refuses the trainer anyway).
    return (
      <Screen>
        <AppText variant="title">{t('notFound.title')}</AppText>
        {back}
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
    const actionKey = `${category}:${to}`;
    const operationId = operationIds.current.get(actionKey) ?? newOperationId();
    operationIds.current.set(actionKey, operationId);
    const result = await consentData.changeGrant(
      { relationshipId: c.relationshipId as Uuid, category, state: to, baseVersion: c.grants[category].version },
      { operationId, accountId: account.id },
    );
    if (result.ok || (result.error.kind !== 'unconfirmed' && result.error.kind !== 'offline')) {
      operationIds.current.delete(actionKey);
    }
    if (result.ok) {
      setRows((r) => ({ ...r, [category]: 'idle' }));
    } else if (result.error.kind === 'stale_revision') {
      setRows((r) => ({ ...r, [category]: 'idle' }));
      setStale(true);
    } else {
      setRows((r) => ({ ...r, [category]: result.error.kind === 'offline' ? 'offline' : 'failed' }));
    }
    reloadConnection();
    reloadHistory();
  };

  return (
    <Screen scroll>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <AppText variant="title">{t('sharing.title', { trainer })}</AppText>
      <AppText color="muted">{t('inv.identity', { trainer, email: c.trainerEmail })}</AppText>
      {stale ? <StatusBanner tone="error" message={t('sharing.stale')} /> : null}
      <AppText variant="caption" color="muted">
        {t('sharing.confirmedLabel')}
      </AppText>
      {CATEGORIES.map((category) => {
        const confirmed = c.grants[category].state;
        const to: GrantState = confirmed === 'shared' ? 'not_shared' : 'shared';
        const state = rows[category];
        return (
          <View
            key={category}
            accessibilityRole="summary"
            accessibilityLabel={categoryName(category)}
            style={{ gap: theme.spacing.space2 }}
          >
            <AppText>{categoryName(category)}</AppText>
            <AppText color="muted">{state === 'requested' ? t('sharing.requested') : stateName(confirmed)}</AppText>
            {state === 'requested' ? null : (
              <Button
                label={actionLabel(to)}
                variant={to === 'shared' ? 'secondary' : 'danger'}
                onPress={() => setConfirming({ category, to })}
              />
            )}
            {state === 'failed' ? <StatusBanner tone="error" message={t('sharing.failed')} /> : null}
            {state === 'offline' ? <StatusBanner tone="error" message={t('error.offlineWrite')} /> : null}
          </View>
        );
      })}
      <AppText variant="caption" color="muted">
        {t('sharing.endHint')}
      </AppText>
      <AppText accessibilityRole="header">{t('sharing.history')}</AppText>
      {history.status === 'loading' ? <Loading label={t('state.loading')} /> : null}
      {history.status === 'error' ? <RetryBlock onRetry={reloadHistory} error={history.error} /> : null}
      {history.status === 'ready' && history.value.length === 0 ? <AppText>{t('sharing.noHistory')}</AppText> : null}
      {history.status === 'ready'
        ? history.value.map((v) => (
            <AppText key={v.id}>
              {t('sharing.historyRow', {
                datetime: formatDateTime(v.changedAt),
                category: categoryName(v.category),
                state: stateName(v.state),
              })}
            </AppText>
          ))
        : null}
      {back}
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
