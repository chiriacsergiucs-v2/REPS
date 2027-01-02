// The sections of a trainer profile, as a reader sees them; an empty one is left out.
import type { ProfileText } from '@reps/domain-discovery';
import { tDiscovery } from '@reps/i18n/discovery';
import { AppText, Card } from '@reps/ui-native';

const SECTIONS = [
  ['description', 'discovery.profile.description'],
  ['services', 'discovery.profile.services'],
  ['conditions', 'discovery.profile.conditions'],
  ['availability', 'discovery.profile.availability'],
] as const;

export function ProfileTexts({ text }: { text: ProfileText }) {
  return (
    <>
      {SECTIONS.filter(([field]) => text[field] !== '').map(([field, label]) => (
        <Card key={field} title={tDiscovery(label)}>
          <AppText selectable>{text[field]}</AppText>
        </Card>
      ))}
    </>
  );
}
