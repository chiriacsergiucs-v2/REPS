// The link of a published profile: a selectable field, copy, share where the browser offers it, and the profile itself.
// The link holds the profile's random handle only, no account id and no personal data.
import { useState, type ReactElement } from 'react';
import { tDiscovery } from '@reps/i18n/discovery';
import { Button, TextField } from '../../../ui-kit/index.ts';

export function ProfileLinkPanel({ href, origin }: { href: string; origin: string }): ReactElement {
  const link = `${origin}${href}`;
  const [copy, setCopy] = useState<'none' | 'copied' | 'failed'>('none');
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const onCopy = async () => {
    setCopy('none');
    try {
      await navigator.clipboard.writeText(link);
      setCopy('copied');
    } catch {
      setCopy('failed');
    }
  };
  return (
    <section className="discovery__section">
      <h2>{tDiscovery('discovery.profile.linkHeading')}</h2>
      <TextField
        label={tDiscovery('discovery.profile.link')}
        value={link}
        onChange={() => undefined}
        hint={tDiscovery('discovery.profile.linkHint')}
        readOnly
        multiline
      />
      <div className="discovery__actions">
        <Button variant="secondary" onPress={() => void onCopy()}>
          {tDiscovery('discovery.profile.copyLink')}
        </Button>
        {canShare ? (
          <Button variant="secondary" onPress={() => void navigator.share({ url: link }).catch(() => undefined)}>
            {tDiscovery('discovery.profile.share')}
          </Button>
        ) : null}
      </div>
      {copy === 'failed' ? (
        <p className="field__error" role="alert">
          {tDiscovery('discovery.profile.copyFailed')}
        </p>
      ) : null}
      <p role="status">{copy === 'copied' ? tDiscovery('discovery.profile.copied') : ''}</p>
      <a className="link link--standalone" href={href}>
        {tDiscovery('discovery.profile.view')}
      </a>
    </section>
  );
}
