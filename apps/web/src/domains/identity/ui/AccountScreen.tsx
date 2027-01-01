// SCR-002 Account (screens.md; F-001): who is signed in, the import and export entries of the enabled features, and
// sign-out. The email line comes from getMyProfile (C-ID-05) and falls back to the session's address. Sign-out is the
// shell's: it ends the session on this device and drops the account and every screen holding server data (no journal
// data stays in memory, ADR-011); the device draft is kept (F-001 E2).
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { ConfirmDialog, ListRow, ReadError } from '../../../ui-kit/index.ts';
import type { IdentityData } from '@reps/domain-identity/data';
import { AccountPanel, type AccountLink } from './AccountPanel.tsx';
import { AppearanceSection } from './AppearanceSection.tsx';
import { ConsentSection, type ConsentSectionProps } from './ConsentSection.tsx';
import { RestAlertSetting } from './RestAlertSetting.tsx';
import './identity.css';

export interface AccountScreenProps {
  identity: IdentityData;
  /** The session's address, shown until the profile answers. */
  sessionEmail: string;
  links: ReadonlyArray<AccountLink>;
  /** Ends the session (C-ID-04) and leaves the screen; owned by the shell, which holds the session state. */
  onSignOut(): Promise<void>;
  /**
   * Asked at the press of "Ieși din cont": true when a workout draft of this account is on the device, which first
   * shows `account.signOutDraft` (UIAC-SCR002-02). The shell answers it from the strength draft read (C-ST-25).
   */
  draftOnDevice?: () => Promise<boolean>;
  /** The admin dashboard's path; the row shows only when the database says the account is an admin (Task 694). */
  adminHref?: string;
  /** The design generator's path: a developer tool, so its row shows to admins only. */
  designHref?: string;
  /** The accent colour section (Task 228, F-124); absent when the shell does not pass it. */
  accentSection?: ReactNode;
  /** The end-of-rest signal switch; passed only when the rest timer (F-048) is enabled. */
  restAlert?: boolean;
  /** The health consent section (WP-065, AC-F001-07); absent when the shell does not pass it. */
  consent?: Omit<ConsentSectionProps, 'identity'>;
  /** Shows the setup wizard again; passed only with the health consent. */
  onSetup?: (() => void) | undefined;
}

export function AccountScreen(props: AccountScreenProps): ReactElement {
  const { identity, sessionEmail, links, onSignOut, draftOnDevice, consent, adminHref, accentSection, restAlert } =
    props;
  const { onSetup, designHref } = props;
  const [admin, setAdmin] = useState(false);
  const [warn, setWarn] = useState(false);
  const [email, setEmail] = useState<string | null>(sessionEmail || null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const signingOut = useRef(false);

  useEffect(() => {
    document.title = `${t('account.title')} · ${t('shell.wordmark')}`;
  }, []);

  useEffect(() => {
    let live = true;
    void identity.getMyProfile().then((profile) => {
      if (!live) return;
      if (profile.ok) {
        setEmail(profile.value.email);
        setFailed(false);
      } else if (profile.error.kind !== 'offline') {
        setFailed(!sessionEmail);
      }
    });
    return () => {
      live = false;
    };
  }, [identity, sessionEmail, attempt]);

  useEffect(() => {
    if (!adminHref) return;
    let live = true;
    void identity.isAdmin().then((answer) => {
      if (live) setAdmin(answer.ok && answer.value);
    });
    return () => {
      live = false;
    };
  }, [identity, adminHref]);

  const rows: AccountLink[] = [...links];
  if (admin && adminHref) rows.push({ to: adminHref, labelKey: 'account.admin', group: 'about' });
  if (admin && designHref) rows.push({ to: designHref, labelKey: 'account.design', group: 'about' });

  return (
    <div className="screen account">
      <h1 tabIndex={-1} className="screen__title">
        {t('account.title')}
      </h1>
      {failed ? <ReadError text={t('error.generic')} onRetry={() => setAttempt((n) => n + 1)} /> : null}
      <AccountPanel
        email={email}
        links={rows}
        settings={restAlert ? <RestAlertSetting /> : null}
        onSignOut={() =>
          void (async () => {
            if (signingOut.current) return; // a double press signs out once
            signingOut.current = true;
            try {
              // The draft is kept either way (F-001 E2); the warning only says so. A failed read of the device
              // draft never stands in the way of signing out (A4-17).
              const draft = draftOnDevice ? await draftOnDevice().catch(() => false) : false;
              if (draft) {
                setWarn(true);
                signingOut.current = false;
              } else await onSignOut();
            } catch (error) {
              signingOut.current = false;
              throw error;
            }
          })()
        }
      >
        {onSetup ? <ListRow title={t('onboarding.again')} onPress={onSetup} /> : null}
        <AppearanceSection />
        {accentSection}
        {consent ? <ConsentSection identity={identity} {...consent} /> : null}
      </AccountPanel>
      <ConfirmDialog
        open={warn}
        title={t('account.signOut')}
        body={t('account.signOutDraft')}
        confirmLabel={t('account.signOut')}
        cancelLabel={t('action.cancel')}
        tone="neutral"
        onConfirm={() => {
          setWarn(false);
          if (signingOut.current) return;
          signingOut.current = true;
          void onSignOut().catch(() => {
            signingOut.current = false;
          });
        }}
        onCancel={() => setWarn(false)}
      />
    </div>
  );
}
