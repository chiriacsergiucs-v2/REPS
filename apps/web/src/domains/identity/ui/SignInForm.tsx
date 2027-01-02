// CMP-060 SignInForm (components.md): step email, then step code. Presentational; the container SignInScreen calls the
// data layer and navigates. Errors are announced in the form (role=alert); the "code sent" line is a polite live
// region; on the code step focus moves to the code field (screens.md SCR-001 Accessibility).
import type { FormEvent, ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { Button, ErrorSummary, TextField } from '../../../ui-kit/index.ts';
import './identity.css';

export interface SignInFormProps {
  step: 'email' | 'code';
  email: string;
  code: string;
  onEmailChange(v: string): void;
  onCodeChange(v: string): void;
  onRequestCode(): void;
  onVerify(): void;
  onResend(): void;
  /** Answered resends; a new value announces the "code sent" line again. */
  resends: number;
  onChangeEmail(): void;
  busy: boolean;
  errorKey: MessageKey | null;
  /** A local check failed on the visible field (email syntax or code digits). */
  fieldErrorKey: MessageKey | null;
  invitationContext: boolean;
  /** The id of the h1 that names the form. */
  labelledBy: string;
}

const EMAIL_ID = 'signin-email';
const CODE_ID = 'signin-code';

export function SignInForm(props: SignInFormProps): ReactElement {
  const { step, busy, errorKey, fieldErrorKey } = props;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return; // double submit ignored (SCR-001 Loading)
    if (step === 'email') props.onRequestCode();
    else props.onVerify();
  };
  const fieldError = fieldErrorKey ? t(fieldErrorKey) : undefined;
  const fieldId = step === 'email' ? EMAIL_ID : CODE_ID;
  return (
    <form className="signin__form" aria-labelledby={props.labelledBy} onSubmit={submit} noValidate>
      {props.invitationContext ? <p className="signin__context">{t('auth.invitationContext')}</p> : null}
      {fieldError ? <ErrorSummary problems={[{ fieldId, message: fieldError }]} /> : null}
      {errorKey ? (
        <p role="alert" className="signin__error">
          {t(errorKey)}
        </p>
      ) : null}
      <div aria-live="polite" className="signin__sent">
        {step === 'code' ? <span key={props.resends}>{t('auth.codeSent', { email: props.email })}</span> : null}
      </div>
      {step === 'email' ? (
        <section className="card signin__card">
          <TextField
            key="email"
            id={EMAIL_ID}
            label={t('auth.email.label')}
            type="email"
            autoComplete="email"
            value={props.email}
            onChange={props.onEmailChange}
            {...(fieldError ? { error: fieldError } : {})}
          />
          <Button variant="primary" type="submit" busy={busy}>
            {busy ? t('state.loading') : t('auth.sendCode')}
          </Button>
        </section>
      ) : (
        <>
          <section className="card signin__card">
            <div className="signin__code">
              <TextField
                key="code"
                id={CODE_ID}
                label={t('auth.code.label')}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                value={props.code}
                onChange={props.onCodeChange}
                {...(fieldError ? { error: fieldError } : {})}
              />
            </div>
            <Button variant="primary" type="submit" busy={busy}>
              {busy ? t('state.loading') : t('auth.verify')}
            </Button>
          </section>
          <div className="signin__secondary">
            <Button variant="text" onPress={props.onResend}>
              {t('auth.resend')}
            </Button>
            <Button variant="text" onPress={props.onChangeEmail}>
              {t('auth.changeEmail')}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
