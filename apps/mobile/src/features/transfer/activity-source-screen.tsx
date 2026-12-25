// Imported activities and the preferred source (Task 900, F-126; native counterpart of the web's
// transfer/ui/ActivitySourceScreen.tsx, RT-48). The preferred source's activities come first, then the others newest
// first; nothing is merged or hidden. The preference is stored by the database (C-TR-13 family) and needs a connection.
// File import is not on the phone (owner decision, Task 900): this screen only lists what was imported.
import { ACTIVITY_KIND_ALL, activityData, activitySources, orderActivities } from '@reps/domain-transfer';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { AppText, Button, ChoiceGroup, ListRow, OfflineBanner, Screen, StatusBanner } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useOnline } from '../../platform/network.ts';
import { strengthRoutes } from '../routes.ts';
import { LoadingLine, useAccountGuard } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { activityDetails, formatSource, formatStart } from './activity-format.ts';
import { RetryBlock } from '../RetryBlock.tsx';

export function ActivitySourceScreen() {
  const guard = useAccountGuard();
  if ('redirect' in guard) return guard.redirect;
  return <ActivityList accountId={guard.accountId} />;
}

async function readActivities() {
  const [activities, prefs] = await Promise.all([activityData.listActivities(), activityData.listPreferences()]);
  if (!activities.ok) return err(activities.error);
  if (!prefs.ok) return err(prefs.error);
  const mine = prefs.value.find((p) => p.activityKind === ACTIVITY_KIND_ALL);
  return ok({ activities: activities.value, preferred: mine?.preferredSource ?? null });
}

function ActivityList({ accountId }: { accountId: AccountId }) {
  const router = useRouter();
  const online = useOnline();
  const [load, reload] = useLoad(readActivities, { key: accountId, onUnauthenticated: strengthRoutes.signIn });
  const [save, setSave] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');

  const choose = async (source: string) => {
    setSave('saving');
    const input = { activityKind: ACTIVITY_KIND_ALL, preferredSource: source };
    // One id per intended choice, kept while the answer is unknown (BR-019, ADR-010).
    const key = pendingKey(accountId, 'transfer_set_activity_source_preference', ACTIVITY_KIND_ALL);
    const answer = await runWithPending(key, input, (operationId) =>
      activityData.setPreference(input, { operationId, accountId }),
    );
    if (!answer.ok) return setSave('failed');
    setSave('saved');
    reload();
  };

  return (
    <Screen scroll>
      <Button label={t('action.back')} variant="secondary" onPress={() => router.back()} />
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <AppText accessibilityRole="header" variant="title">
        {t('activitySource.list.title')}
      </AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock onRetry={reload} error={load.error} /> : null}
      {load.status === 'ready' ? (
        load.value.activities.length === 0 ? (
          <>
            <AppText color="muted">{t('activitySource.list.empty')}</AppText>
            <AppText color="muted">{t('activitySource.list.emptyPhone')}</AppText>
          </>
        ) : (
          <>
            <AppText accessibilityRole="header">{t('activitySource.source.title')}</AppText>
            <AppText>{t('activitySource.source.intro')}</AppText>
            <ChoiceGroup<string>
              layout="stack"
              legend={t('activitySource.source.legend')}
              value={load.value.preferred}
              options={activitySources(load.value.activities).map((s) => ({ value: s, label: formatSource(s) }))}
              disabled={!online || save === 'saving'}
              onChange={(source) => void choose(source)}
            />
            {save === 'saved' ? <StatusBanner tone="info" message={t('activitySource.source.saved')} /> : null}
            {save === 'failed' ? <StatusBanner tone="error" message={t('activitySource.source.failed')} /> : null}
            {online ? null : <AppText color="muted">{t('activitySource.source.needsOnline')}</AppText>}
            <AppText accessibilityRole="header" color="muted">
              {t('activitySource.list.caption')}
            </AppText>
            {orderActivities(load.value.activities, load.value.preferred).map((a) => (
              <ListRow key={a.id} title={formatStart(a.startedAt)} subtitle={activityDetails(a)} />
            ))}
          </>
        )
      ) : null}
    </Screen>
  );
}
