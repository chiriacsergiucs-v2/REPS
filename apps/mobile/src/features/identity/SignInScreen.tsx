// SCR-001 Sign in (F-001, ADR-007): one step for sign-up and sign-in, the e-mail then the emailed code (the same two
// steps and typed errors as apps/web/src/domains/identity/ui/SignInScreen.tsx). The session itself is held by the backend
// door in the secure store, never in component state. The code is the only way in: a link from the e-mail signs nobody in
// on the phone (owner decision, 2026-12-22).
import { t, type MessageKey } from '@reps/i18n';
import { validateCode, validateEmail, type SignInError } from '@reps/domain-identity';
import {
  AppText,
  BackControl,
  Button,
  OfflineBanner,
  Screen,
  StatusBanner,
  type SubmitAttempt,
  TextField,
  useSubmitErrors,
} from '@reps/ui-native';
import { usePreventRemove, useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { PRIVACY_HREF } from '../routes.ts';
import { useSession } from '../../session/session.tsx';

function messageFor(error: SignInError): MessageKey {
  switch (error.kind) {
    case 'code_invalid_or_expired':
      return 'auth.failed';
    case 'rate_limited':
      return 'auth.tooMany';
    case 'offline':
      return 'error.offlineAction';
    case 'unconfirmed':
      return 'error.generic';
  }
}

export function SignInScreen() {
  const router = useRouter();
  const online = useOnline();
  const { account, identity, signedIn, expired } = useSession();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);
  const [fieldErrorKey, setFieldErrorKey] = useState<MessageKey | null>(null);
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);

  const send = async (then: () => void) => {
    if (busy) return;
    const checked = validateEmail(email);
    if (!checked.ok) {
      setFieldErrorKey('auth.email.invalid');
      setErrorKey(null);
      setAttempt({ messages: [t('auth.email.invalid')], field: 'email' });
      return;
    }
    setFieldErrorKey(null);
    setErrorKey(null);
    setBusy(true);
    const sent = await identity.requestSignInCode({ email: checked.value });
    setBusy(false);
    if (!sent.ok) {
      setErrorKey(messageFor(sent.error));
      return;
    }
    setEmail(checked.value);
    then();
    // The step changes, or a resend succeeds, with nothing else spoken.
    AccessibilityInfo.announceForAccessibility(t('auth.codeSent', { email: checked.value }));
  };

  const verify = async () => {
    if (busy) return;
    const checked = validateCode(code);
    if (!checked.ok) {
      setFieldErrorKey('auth.code.invalid');
      setErrorKey(null);
      setAttempt({ messages: [t('auth.code.invalid')], field: 'code' });
      return;
    }
    setFieldErrorKey(null);
    setErrorKey(null);
    setBusy(true);
    const verified = await identity.verifySignInCode({ email, code: checked.value });
    setBusy(false);
    if (!verified.ok) {
      setErrorKey(messageFor(verified.error));
      return;
    }
    signedIn(verified.value);
  };

  const toEmail = () => {
    setStep('email');
    setCode('');
    setErrorKey(null);
    setFieldErrorKey(null);
  };
  // Android back on the code step returns to the e-mail step, as the Back button does.
  usePreventRemove(step === 'code' && account === null, toEmail);

  const fieldError = fieldErrorKey ? t(fieldErrorKey) : undefined;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={step === 'email' ? () => router.back() : toEmail} />
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      {expired ? <StatusBanner message={t('auth.expired')} /> : null}
      <AppText variant="title">{t('auth.title')}</AppText>
      {errorKey ? <StatusBanner tone="error" message={t(errorKey)} /> : null}
      {step === 'code' ? <AppText>{t('auth.codeSent', { email })}</AppText> : null}
      {step === 'email' ? (
        <>
          <TextField
            ref={fieldRef('email')}
            label={t('auth.email.label')}
            value={email}
            onChangeText={setEmail}
            returnKeyType="send"
            onSubmitEditing={() => void send(() => setStep('code'))}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            {...(fieldError ? { errorText: fieldError } : {})}
          />
          <Button
            label={busy ? t('state.loading') : t('auth.sendCode')}
            disabled={busy}
            onPress={() => void send(() => setStep('code'))}
          />
        </>
      ) : (
        <>
          <TextField
            ref={fieldRef('code')}
            label={t('auth.code.label')}
            value={code}
            onChangeText={setCode}
            returnKeyType="go"
            onSubmitEditing={() => void verify()}
            keyboardType="number-pad"
            autoCapitalize="none"
            autoComplete="one-time-code"
            {...(fieldError ? { errorText: fieldError } : {})}
          />
          <Button label={busy ? t('state.loading') : t('auth.verify')} disabled={busy} onPress={() => void verify()} />
          <Button
            label={t('auth.resend')}
            variant="secondary"
            disabled={busy}
            onPress={() => void send(() => setCode(''))}
          />
          <Button label={t('auth.changeEmail')} variant="secondary" onPress={toEmail} />
        </>
      )}
      <Button label={t('legal.privacyLink')} variant="secondary" onPress={() => router.push(PRIVACY_HREF)} />
    </Screen>
  );
}
