// SCR-001 Sign in (screens.md; F-001, ADR-007): one step for sign-up and sign-in, email then the emailed code. The
// container owns the local state; the session itself is held by the backend SDK (never in component state). The
// typed address is kept in tab session storage so a reload on the code step keeps it (SCR-001 Partial).
import { useEffect, useId, useRef, useState, type ReactElement } from 'react';
import { signInMessage } from '@reps/app-core/sign-in';
import { t, type MessageKey } from '@reps/i18n';
import type { IdentityData } from '@reps/domain-identity/data';
import { type Session, validateCode, validateEmail } from '@reps/domain-identity/model';
import { HeroImage } from '../../../ui-kit/index.ts';
import { SignInForm } from './SignInForm.tsx';
import './identity.css';

export interface SignInScreenProps {
  identity: IdentityData;
  /** The `next` path is the invitation route (shows the invitation context line). */
  invitationContext: boolean;
  /** The ready href of "Am un cod de invitație" (`/autentificare?next=/invitatie`), or null when F-020 is off. */
  haveCodeHref: string | null;
  /** The ready href of the privacy notice (SCR-058), shown before an account exists (LEG-04). */
  privacyHref: string;
  onSignedIn(session: Session): void;
}

const EMAIL_KEY = 'reps-signin-email';

function keptEmail(): string {
  try {
    return globalThis.sessionStorage?.getItem(EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

function keepEmail(email: string | null): void {
  try {
    if (email === null) globalThis.sessionStorage?.removeItem(EMAIL_KEY);
    else globalThis.sessionStorage?.setItem(EMAIL_KEY, email);
  } catch {
    // Storage unavailable: the address is simply not kept across a reload.
  }
}

export function SignInScreen(props: SignInScreenProps): ReactElement {
  const { identity, onSignedIn } = props;
  const titleId = useId();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(keptEmail);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  // Counts answered resends: each one puts the "code sent" line in anew, so it is announced again.
  const [resends, setResends] = useState(0);
  // Set at once on a press, so two presses before the next render send one request (the resend button too, A4-16).
  const inFlight = useRef(false);
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);
  const [fieldErrorKey, setFieldErrorKey] = useState<MessageKey | null>(null);

  useEffect(() => {
    document.title = `${t('auth.title')} · ${t('shell.wordmark')}`;
  }, []);

  const send = async (then: () => void) => {
    if (inFlight.current) return;
    const checked = validateEmail(email);
    if (!checked.ok) {
      setFieldErrorKey('auth.email.invalid');
      setErrorKey(null);
      return;
    }
    setFieldErrorKey(null);
    setErrorKey(null);
    inFlight.current = true;
    setBusy(true);
    const sent = await identity.requestSignInCode({ email: checked.value });
    inFlight.current = false;
    setBusy(false);
    if (!sent.ok) {
      setErrorKey(signInMessage(sent.error));
      return;
    }
    keepEmail(checked.value);
    setEmail(checked.value);
    then();
  };

  const verify = async () => {
    if (inFlight.current) return;
    const checked = validateCode(code);
    if (!checked.ok) {
      setFieldErrorKey('auth.code.invalid');
      setErrorKey(null);
      return;
    }
    setFieldErrorKey(null);
    setErrorKey(null);
    inFlight.current = true;
    setBusy(true);
    const verified = await identity.verifySignInCode({ email, code: checked.value });
    inFlight.current = false;
    setBusy(false);
    if (!verified.ok) {
      setErrorKey(signInMessage(verified.error));
      return;
    }
    keepEmail(null);
    onSignedIn(verified.value);
  };

  return (
    <div className="screen signin">
      <div className="screen-header screen-header--stacked">
        <HeroImage art="intra-in-cont" variant="thumb" />
        <div className="screen-header__text">
          <h1 id={titleId} tabIndex={-1} className="screen__title">
            {t('auth.title')}
          </h1>
          <p className="signin__context">{t('auth.product')}</p>
        </div>
      </div>
      <SignInForm
        step={step}
        email={email}
        code={code}
        onEmailChange={setEmail}
        onCodeChange={setCode}
        onRequestCode={() => void send(() => setStep('code'))}
        onVerify={() => void verify()}
        onResend={() =>
          void send(() => {
            setCode('');
            setResends((n) => n + 1);
          })
        }
        resends={resends}
        onChangeEmail={() => {
          setStep('email');
          setCode('');
          setErrorKey(null);
          setFieldErrorKey(null);
        }}
        busy={busy}
        errorKey={errorKey}
        fieldErrorKey={fieldErrorKey}
        invitationContext={props.invitationContext}
        labelledBy={titleId}
      />
      {props.haveCodeHref ? (
        <p className="signin__invite">
          <a className="link" href={props.haveCodeHref}>
            {t('conn.haveCode')}
          </a>
        </p>
      ) : null}
      <p className="signin__legal">
        <a className="link" href={props.privacyHref}>
          {t('legal.privacyLink')}
        </a>
      </p>
    </div>
  );
}
