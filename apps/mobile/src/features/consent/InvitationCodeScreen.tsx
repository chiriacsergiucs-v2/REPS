// SCR-031 Invitation code (F-020, D-319): a typed code becomes the invitation screen; the secret is held in memory only
// (UI-D25) and read only from this field (TH-048). A link carrying a token arrives with Task 712 and is not handled here.
import { consentData, readInvitationSecret } from '@ritm/domain-consent';
import { t } from '@ritm/i18n';
import { AppText, Button, Screen, TextField } from '@ritm/ui-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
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
    const secret = readInvitationSecret(null, code);
    if (!secret.ok) {
      setError(t('code.invalid'));
      return;
    }
    if (!online) {
      setError(t('error.offlineAction'));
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
      <AppText variant="title">{t('code.title')}</AppText>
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
      <Button label={busy ? t('state.loading') : t('action.continue')} disabled={busy} onPress={() => void submit()} />
      <Button label={t('action.back')} variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}
