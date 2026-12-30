// The sections of a trainer profile, as a reader sees them; an empty one is left out.
import type { ReactElement } from 'react';
import { tDiscovery } from '@reps/i18n/discovery';
import type { ProfileText } from '@reps/domain-discovery/model';

const SECTIONS = [
  ['description', 'discovery.profile.description'],
  ['services', 'discovery.profile.services'],
  ['conditions', 'discovery.profile.conditions'],
  ['availability', 'discovery.profile.availability'],
] as const;

export function ProfileTexts({ text }: { text: ProfileText }): ReactElement {
  return (
    <>
      {SECTIONS.filter(([field]) => text[field] !== '').map(([field, label]) => (
        <section key={field} className="discovery__section">
          <h2>{tDiscovery(label)}</h2>
          <p className="discovery__text">{text[field]}</p>
        </section>
      ))}
    </>
  );
}
