// SCR-122 Trainer profile (Task 499, F-076): a published profile as any signed-in user reads it. One that was withdrawn
// and one that never existed look the same. The text is the trainer's own and the screen says nobody checked it.
import { useCallback, type ReactElement, type ReactNode } from 'react';
import { tDiscovery } from '@reps/i18n/discovery';
import type { DiscoveryData } from '@reps/domain-discovery/data';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { EmptyState, LoadingState, ReadError, readFailureText, ScreenTitle, useLoad } from '../../../ui-kit/index.ts';
import { ProfileTexts } from './ProfileTexts.tsx';
import './discovery.css';

export interface TrainerProfileScreenProps {
  data: DiscoveryData;
  profileId: Uuid;
  /** Under a profile that is shown: how to reach its trainer. */
  children?: ReactNode;
}

export function TrainerProfileScreen({ data, profileId, children }: TrainerProfileScreenProps): ReactElement {
  // "Not found" is an answer here, not a failed read: a profile withdrawn while it is open leaves the screen at the next
  // refetch (useLoad keeps the shown value when a refetch fails).
  const read = useCallback(async () => {
    const found = await data.getPublishedProfile({ profileId });
    return !found.ok && found.error.kind === 'not_found' ? ok(null) : found;
  }, [data, profileId]);
  const [profile, reload] = useLoad(read);
  const shown = profile.status === 'ready' ? profile.value : null;
  return (
    <div className="screen discovery">
      <ScreenTitle>{shown?.name || tDiscovery('discovery.profile.title')}</ScreenTitle>
      {profile.status === 'loading' ? <LoadingState rows={3} /> : null}
      {profile.status === 'error' ? <ReadError text={readFailureText(profile.error)} onRetry={reload} /> : null}
      {profile.status === 'ready' && !shown ? <EmptyState text={tDiscovery('discovery.profile.notFound')} /> : null}
      {shown ? (
        <>
          <ProfileTexts text={shown} />
          <p className="field__hint">{tDiscovery('discovery.profile.unverified')}</p>
          {children}
        </>
      ) : null}
    </div>
  );
}
