// SCR-001 Sign in (F-001, ADR-007): one step for sign-up and sign-in, the e-mail then the emailed code (the same two
// steps and typed errors as apps/web/src/domains/identity/ui/SignInScreen.tsx). The session itself is held by the backend
// door in the secure store, never in component state. The code is the only way in: a link from the e-mail signs nobody in
// on the phone (owner decision, 2026-12-22). The barbell above the form follows what is typed (Task 1074, SignInScene.tsx);
// it stays in view over the keyboard, so the line about the product is under the form.
import { signInMessage } from '@reps/app-core/sign-in';
import { t, type MessageKey } from '@reps/i18n';
import { validateCode, validateEmail } from '@reps/domain-identity';
import {
  AppText,
  BackControl,
  Button,
  Card,
  LOGO_COVER_MS,
  OfflineBanner,
  Screen,
  ScreenScrollRef,
  StatusBanner,
  type SubmitAttempt,
  TextButton,
  TextField,
  useLogoTakeOff,
  useReduceMotion,
  useSubmitErrors,
} from '@reps/ui-native';
import { usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Keyboard, type ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnline } from '../../platform/network.ts';
import { PRIVACY_HREF } from '../routes.ts';
import { useSession } from '../../session/session.tsx';
import { CodeField } from './CodeField.tsx';
import { LIFT_MS, SignInScene, type EmailParts } from './SignInScene.tsx';

/** How much of the address is there, for the bar's three zones: lengths only, no text leaves the form. */
function emailParts(email: string, valid: boolean): EmailParts {
  const text = email.trim();
  const at = text.indexOf('@');
  if (at < 0) return { name: Math.min(text.length / 8, 1), at: 0, domain: 0 };
  return { name: at > 0 ? 1 : 0, at: 1, domain: valid ? 1 : Math.min((text.length - at - 1) / 12, 0.9) };
}

export function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
  const reduceMotion = useReduceMotion();
  const takeOff = useLogoTakeOff();
  const [done, setDone] = useState(false);
  // What was last sent and refused: the barbell shows it until the field changes.
  const [refusedText, setRefusedText] = useState<string | null>(null);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const sceneTop = useRef(0);
  const { fontScale } = useWindowDimensions();
  useEffect(() => {
    // With large text the barbell and the form do not both fit: the system keeps the field in view by itself.
    if (fontScale > 1.3) return;
    // Over the keyboard there is room for the barbell and the form, not for the title above them.
    const shown = Keyboard.addListener('keyboardDidShow', () =>
      scrollRef.current?.scrollTo({ y: sceneTop.current, animated: true }),
    );
    return () => shown.remove();
  }, [fontScale]);

  const send = async (then: () => void) => {
    if (busy) return;
    const checked = validateEmail(email);
    if (!checked.ok) {
      setFieldErrorKey('auth.email.invalid');
      setErrorKey(null);
      setAttempt({ messages: [t('auth.email.invalid')], field: 'email' });
      setRefusedText(email);
      return;
    }
    setFieldErrorKey(null);
    setErrorKey(null);
    setRefusedText(null);
    setBusy(true);
    const sent = await identity.requestSignInCode({ email: checked.value });
    setBusy(false);
    if (!sent.ok) {
      setErrorKey(signInMessage(sent.error));
      setRefusedText(step === 'email' ? email : code);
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
      setRefusedText(code);
      return;
    }
    setFieldErrorKey(null);
    setErrorKey(null);
    setRefusedText(null);
    setBusy(true);
    const verified = await identity.verifySignInCode({ email, code: checked.value });
    if (!verified.ok) {
      setBusy(false);
      setErrorKey(signInMessage(verified.error));
      setRefusedText(code);
      return;
    }
    // The form stays busy while the barbell goes up; the app replaces this screen after it. The bar at the top, which the
    // open keyboard had moved out of view, comes back meanwhile, and its logo flies to the app's top bar (Task 1077).
    setDone(true);
    Keyboard.dismiss();
    scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });
    if (!reduceMotion) await new Promise((resolve) => setTimeout(resolve, LIFT_MS));
    takeOff(true);
    if (!reduceMotion) await new Promise((resolve) => setTimeout(resolve, LOGO_COVER_MS));
    signedIn(verified.value);
  };

  const toEmail = () => {
    if (done) return;
    setStep('email');
    setCode('');
    setErrorKey(null);
    setFieldErrorKey(null);
  };
  // Android back on the code step returns to the e-mail step, as the Back button does.
  usePreventRemove(step === 'code' && account === null, toEmail);

  const fieldError = fieldErrorKey ? t(fieldErrorKey) : undefined;
  const valid = validateEmail(email).ok;
  return (
    <ScreenScrollRef.Provider value={scrollRef}>
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={step === 'email' ? () => router.back() : toEmail} />
        {online ? null : <OfflineBanner message={t('banner.offline')} />}
        {expired ? <StatusBanner message={t('auth.expired')} /> : null}
        <AppText variant="title" align="center" accessibilityRole="header">
          {t('auth.title')}
        </AppText>
        <View
          onLayout={({ nativeEvent }) => {
            sceneTop.current = nativeEvent.layout.y - insets.top;
          }}
        >
          <SignInScene
            email={emailParts(email, valid)}
            valid={valid}
            digits={step === 'code' ? code.replace(/\D/g, '').length : null}
            busy={busy && !done}
            refused={refusedText !== null && refusedText === (step === 'email' ? email : code)}
            done={done}
          />
        </View>
        {errorKey ? <StatusBanner tone="error" message={t(errorKey)} /> : null}
        {step === 'email' ? (
          <Card>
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
          </Card>
        ) : (
          <>
            <Card>
              {/* An error takes its place, so the button stays above the keyboard. */}
              {errorKey ? null : <AppText>{t('auth.codeSent', { email })}</AppText>}
              <CodeField
                ref={fieldRef('code')}
                label={t('auth.code.label')}
                value={code}
                onChangeText={(next) => {
                  // The code is accepted: the plates stay as they are while the bar goes up.
                  if (!done) setCode(next);
                }}
                onSubmit={() => void verify()}
                errorText={fieldError}
              />
              <Button
                label={busy ? t('state.loading') : t('auth.verify')}
                disabled={busy}
                onPress={() => void verify()}
              />
            </Card>
            <Button
              label={t('auth.resend')}
              variant="secondary"
              disabled={busy}
              onPress={() => void send(() => setCode(''))}
            />
            <Button label={t('auth.changeEmail')} variant="secondary" disabled={done} onPress={toEmail} />
          </>
        )}
        <AppText align="center" color="muted">
          {t('auth.product')}
        </AppText>
        <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
          <TextButton label={t('legal.privacyLink')} onPress={() => router.push(PRIVACY_HREF)} />
        </View>
      </Screen>
    </ScreenScrollRef.Provider>
  );
}
