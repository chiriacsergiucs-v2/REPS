// SCR-058 Privacy notice (screens.md; LEG-04, WP-083): reachable signed out from SCR-001 (before an account exists) and
// signed in from SCR-002. The text is a draft the owner approves before release (OA-13); it states only decided facts
// (D-487, D-488). The controller's identity comes from release configuration (ADR-027).
import { ListRow, ScreenTitle } from '../../ui-kit/index.ts';
import type { ReactElement } from 'react';
import type { ControllerResult } from '../../platform/controller.ts';
import { PRIVACY_DATA_KEYS, PRIVACY_RECIPIENT_KEYS, t, type MessageKey } from '@reps/i18n';
import { BackButton } from '../BackButton.tsx';
import { ControllerDetails } from './ControllerDetails.tsx';

export interface PrivacyNoticeProps {
  controller: ControllerResult;
  /** Where "Înapoi" leads: the account screen when signed in, sign-in otherwise. */
  parent: string;
}

const SECTIONS = [
  'legal.controller.title',
  'legal.data.title',
  'legal.basis.title',
  'legal.recipients.title',
  'legal.retention.title',
  'legal.rights.title',
] as const;
type SectionTitle = (typeof SECTIONS)[number];

/** Scrolls to a section and moves focus to its heading, without a history entry that "Înapoi" would have to cross. */
function jump(id: string): void {
  const heading = document.getElementById(id);
  heading?.scrollIntoView?.();
  heading?.focus({ preventScroll: true });
}

function Section({ title, children }: { title: SectionTitle; children: ReactElement | ReactElement[] }): ReactElement {
  return (
    <section className="card legal__section">
      <h2 id={title} tabIndex={-1}>
        {t(title)}
      </h2>
      {children}
    </section>
  );
}

const List = ({ keys }: { keys: ReadonlyArray<MessageKey> }) => (
  <ul className="legal__list">
    {keys.map((key) => (
      <li key={key}>{t(key)}</li>
    ))}
  </ul>
);

export function PrivacyNotice({ controller, parent }: PrivacyNoticeProps): ReactElement {
  return (
    <div className="screen legal">
      <BackButton parent={parent} />
      <ScreenTitle>{t('legal.privacy.title')}</ScreenTitle>
      <p>{t('legal.privacy.intro')}</p>
      <nav className="card" aria-label={t('legal.contents')}>
        <ul className="list">
          {SECTIONS.map((title) => (
            <li key={title}>
              <ListRow onPress={() => jump(title)} title={t(title)} />
            </li>
          ))}
        </ul>
      </nav>
      <Section title="legal.controller.title">
        <p>{t('legal.controller.body')}</p>
        <ControllerDetails controller={controller} withContact />
      </Section>
      <Section title="legal.data.title">
        <List keys={PRIVACY_DATA_KEYS} />
      </Section>
      <Section title="legal.basis.title">
        <p>{t('legal.basis.body')}</p>
      </Section>
      <Section title="legal.recipients.title">
        <List keys={PRIVACY_RECIPIENT_KEYS} />
      </Section>
      <Section title="legal.retention.title">
        <p>{t('legal.retention.body')}</p>
      </Section>
      <Section title="legal.rights.title">
        <p>{t('legal.rights.body')}</p>
        <p>{t('legal.rights.how')}</p>
        <p>{t('legal.rights.complaint')}</p>
      </Section>
    </div>
  );
}
