// SCR-122 Trainer profile on the phone (Task 1069, F-076; web: TrainerProfileScreen): a published profile as any
// signed-in user reads it. One that was withdrawn and one that never existed look the same. The text is the trainer's
// own and the screen says nobody checked it.
import { discoveryData } from '@reps/domain-discovery';
import { t } from '@reps/i18n';
import { tDiscovery } from '@reps/i18n/discovery';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { AppText, BackControl, Card, OfflineBanner, Screen } from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { useOnline } from '../../platform/network.ts';
import { PullToRefresh } from '../PullToRefresh.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { ProfileTexts } from './ProfileTexts.tsx';
import { useKeptRead } from './use-discovery-read.ts';

const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));

/** `profileId` is null for a link that names no profile; `children` is how to reach the trainer of a shown one. */
export function TrainerProfileScreen({ profileId, children }: { profileId: Uuid | null; children?: ReactNode }) {
  const online = useOnline();
  // "Not found" is an answer here, not a failed read: a profile withdrawn while it is open leaves at the next look.
  const read = useCallback(async () => {
    if (profileId === null) return ok(null);
    const found = await discoveryData.getPublishedProfile({ profileId });
    return !found.ok && found.error.kind === 'not_found' ? ok(null) : found;
  }, [profileId]);
  const [profile, reload, refresh] = useLoad(useKeptRead(read));
  const shown = profile.status === 'ready' ? profile.value : null;
  return (
    <Screen scroll refreshControl={<PullToRefresh onRefresh={refresh} />}>
      <BackControl label={t('action.back')} onPress={back} />
      <AppText variant="title">{shown?.name || tDiscovery('discovery.profile.title')}</AppText>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      {profile.status === 'loading' ? <LoadingLine /> : null}
      {profile.status === 'error' ? <RetryBlock error={profile.error} onRetry={reload} /> : null}
      {profile.status === 'ready' && !shown ? (
        <Card>
          <AppText color="muted">{tDiscovery('discovery.profile.notFound')}</AppText>
        </Card>
      ) : null}
      {shown ? (
        <>
          <ProfileTexts text={shown} />
          <AppText color="muted">{tDiscovery('discovery.profile.unverified')}</AppText>
          {children}
        </>
      ) : null}
    </Screen>
  );
}
