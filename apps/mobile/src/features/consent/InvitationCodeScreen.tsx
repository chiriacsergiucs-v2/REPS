// SCR-031 Invitation code (F-020, D-319): a typed code becomes the invitation screen; the secret is held in memory only
// (UI-D25) and read only from this field (TH-048). A link carrying a token arrives with Task 712 and is not handled here.
import { consentData, readInvitationSecret } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { AppText, BackControl, Button, Screen, TextField, Card, HeroImage } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { holdFound, holdSecret } from './held.ts';

export function InvitationCodeScreen() {
  const router = useRouter();
  const online = useOnline();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    // A second press refused the same way changes no state, so it is spoken here.
    const refuse = (text: string) => {
      if (error === text) AccessibilityInfo.announceForAccessibility(text);
      setError(text);
    };
    const secret = readInvitationSecret(null, code);
    if (!secret.ok) {
      refuse(t('code.invalid'));
      return;
    }
    if (!online) {
      refuse(t('error.offlineAction'));
      return;
    }
    setBusy(true);
    const preview = await consentData.previewInvitation(secret.value);
    setBusy(false);
    if (preview.ok) {
      holdSecret(secret.value);
      holdFound({ preview: preview.value, error: null });
      router.replace('/invitation');
      return;
    }
    switch (preview.error.kind) {
      case 'invitation_invalid':
        setError(t('code.invalid'));
        return;
      case 'invitation_expired':
        setError(t('inv.expired'));
        return;
      case 'own_invitation':
      case 'already_connected':
        holdSecret(secret.value);
        holdFound({ preview: null, error: preview.error });
        router.replace('/invitation');
        return;
      case 'rate_limited':
        setError(t('auth.tooMany'));
        return;
      case 'offline':
        setError(t('error.offlineAction'));
        return;
      default:
        setError(t('error.generic'));
    }
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <AppText variant="title" align="center">
        {t('code.title')}
      </AppText>
      <View style={{ width: '62%', alignSelf: 'center' }}>
        <HeroImage art="cod-de-invitatie" variant="banner" />
      </View>
      <Card>
        <TextField
          label={t('code.label')}
          value={code}
          onChangeText={(v) => {
            setCode(v);
            setError(null);
          }}
          autoComplete="off"
          autoCapitalize="characters"
          {...(error ? { errorText: error } : {})}
        />
        <Button
          label={busy ? t('state.loading') : t('action.continue')}
          disabled={busy}
          onPress={() => void submit()}
        />
      </Card>
    </Screen>
  );
}
