// A stub: Task 707 (identity screens, phase 4a) replaces this route with the e-mail code sign-in. Until then the
// form shows the labels of SCR-001 and sends nothing: the send button stays disabled and no request is made.
import { t } from '@ritm/i18n';
import { AppText, Button, Screen, TextField } from '@ritm/ui-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  return (
    <Screen scroll>
      <AppText variant="title">{t('auth.title')}</AppText>
      <TextField
        label={t('auth.email.label')}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <Button label={t('auth.sendCode')} onPress={() => undefined} disabled />
      <Button label={t('action.back')} variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}
