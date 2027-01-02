// Add a friend by their code (Task 1070; web: FriendRequestScreen). The request shows the sender's name only if they
// choose so, and only after it is accepted. The typed code stays in this screen's state only.
import { socialData, type SocialCommandError } from '@reps/domain-social';
import { t } from '@reps/i18n';
import { tSocial } from '@reps/i18n/social';
import {
  AppText,
  BackControl,
  Button,
  Card,
  Checkbox,
  OfflineBanner,
  Screen,
  StatusBanner,
  type SubmitAttempt,
  TextField,
  useSubmitErrors,
} from '@reps/ui-native';
import { useState } from 'react';
import { useOnline } from '../../platform/network.ts';
import { useAccount } from '../../session/session.tsx';
import { toFriends, useSocialCommand } from './shared.ts';

const refusal = (error: SocialCommandError): string | null => {
  if (error.kind === 'not_found') return tSocial('social.request.notFound');
  if (error.kind !== 'invalid') return null;
  if (error.code === 'too_many') return tSocial('social.friends.full');
  if (error.code === 'own_code') return tSocial('social.request.own');
  return error.code === 'already_linked' ? tSocial('social.request.linked') : null;
};

export function FriendRequestScreen() {
  const accountId = useAccount().id;
  const online = useOnline();
  const { run, busy, failure } = useSocialCommand(accountId);
  const [code, setCode] = useState('');
  const [shareName, setShareName] = useState(false);
  const [sent, setSent] = useState(false);
  const [missing, setMissing] = useState(false);
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);

  const send = () => {
    if (busy) return;
    setSent(false);
    const input = { code: code.trim(), shareName };
    setMissing(input.code === '');
    if (input.code === '') return setAttempt({ messages: [tSocial('social.request.required')], field: 'code' });
    void run('social_request_friend', input, (opts) => socialData.requestFriend(input, opts), refusal).then((ok) => {
      if (!ok) return;
      setCode('');
      setSent(true);
    });
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={toFriends} />
      <AppText variant="title">{tSocial('social.request.title')}</AppText>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <Card>
        <TextField
          ref={fieldRef('code')}
          label={tSocial('social.request.code')}
          value={code}
          onChangeText={setCode}
          editable={!busy}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect={false}
          returnKeyType="send"
          onSubmitEditing={send}
          {...(missing ? { errorText: tSocial('social.request.required') } : {})}
        />
        <Checkbox
          label={tSocial('social.friends.shareName')}
          checked={shareName}
          onChange={setShareName}
          disabled={busy}
        />
        {sent ? <StatusBanner message={tSocial('social.request.sent')} /> : null}
        {failure ? <StatusBanner tone="error" message={failure} /> : null}
        <Button label={tSocial('social.request.send')} disabled={busy} onPress={send} />
      </Card>
    </Screen>
  );
}
