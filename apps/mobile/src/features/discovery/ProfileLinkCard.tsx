// The link of a published profile and the way to the profile itself. The link is offered when this build has the web
// address (platform/web-origin.ts): selectable, and through the system share sheet.
import { tDiscovery } from '@reps/i18n/discovery';
import { AppText, Button, Card, TextButton } from '@reps/ui-native';
import { router } from 'expo-router';
import { Share } from 'react-native';
import { webRoot } from '../../platform/web-origin.ts';
import { trainerHref } from '../routes.ts';
import { profileLink } from './profile-link.ts';

export function ProfileLinkCard({ profileId }: { profileId: string }) {
  const link = webRoot === null ? null : profileLink(webRoot, profileId);
  return (
    <Card title={tDiscovery('discovery.profile.linkHeading')}>
      {link === null ? null : (
        <>
          <AppText variant="caption" color="muted" weight="600">
            {tDiscovery('discovery.profile.link')}
          </AppText>
          <AppText selectable>{link}</AppText>
          <AppText color="muted">{tDiscovery('discovery.profile.linkHint')}</AppText>
          <Button
            variant="secondary"
            icon="share"
            label={tDiscovery('discovery.profile.share')}
            onPress={() => void Share.share({ message: link }).catch(() => undefined)}
          />
        </>
      )}
      <TextButton label={tDiscovery('discovery.profile.view')} onPress={() => router.push(trainerHref(profileId))} />
    </Card>
  );
}
