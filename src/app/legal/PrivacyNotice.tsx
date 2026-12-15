// SCR-058 Privacy notice (screens.md; LEG-04, WP-083): reachable signed out from SCR-001 (before an account exists) and
// signed in from SCR-002. The text is a draft the owner approves before release (OA-13); it states only decided facts
// (D-487, D-488). The controller's identity comes from release configuration (ADR-027).
import type { ReactElement } from 'react';
import type { ControllerResult } from '../../platform/controller.ts';
import { t, type MessageKey } from '../../platform/i18n/index.ts';
import { BackButton } from '../BackButton.tsx';
import { ScreenTitle } from '../ScreenTitle.tsx';
import { ControllerDetails } from './ControllerDetails.tsx';
import './legal.css';

export interface PrivacyNoticeProps {
  controller: ControllerResult;
  /** Where "Înapoi" leads: the account screen when signed in, sign-in otherwise. */
  parent: string;
}

const DATA: ReadonlyArray<MessageKey> = [
  'legal.data.account',
  'legal.data.journal',
  'legal.data.sharing',
  'legal.data.pilot',
  'legal.data.email',
];
const RECIPIENTS: ReadonlyArray<MessageKey> = [
  'legal.recipients.backend',
  'legal.recipients.host',
  'legal.recipients.email',
  'legal.recipients.trainer',
];

function Section({ title, children }: { title: MessageKey; children: ReactElement | ReactElement[] }): ReactElement {
  return (
    <section className="legal__section">
      <h2>{t(title)}</h2>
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
      <Section title="legal.controller.title">
        <p>{t('legal.controller.body')}</p>
        <ControllerDetails controller={controller} withContact />
      </Section>
      <Section title="legal.data.title">
        <List keys={DATA} />
      </Section>
      <Section title="legal.basis.title">
        <p>{t('legal.basis.body')}</p>
      </Section>
      <Section title="legal.recipients.title">
        <List keys={RECIPIENTS} />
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
