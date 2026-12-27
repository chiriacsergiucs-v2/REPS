// Add a friend by their code (Task 406, RT-91). The request shows the sender's name only if they choose so, and only
// after it is accepted.
import { useRef, useState, type ReactElement } from 'react';
import { tSocial } from '@reps/i18n/social';
import type { SocialCommandError, SocialData } from '@reps/domain-social/data';
import type { AccountId } from '@reps/shared/ids';
import { Button, Checkbox, TextField, useToast, ScreenTitle } from '../../../ui-kit/index.ts';
import { useSocialCommand } from './shared.tsx';

export interface FriendRequestScreenProps {
  data: SocialData;
  accountId: AccountId;
  onSent(): void;
}

const refusal = (error: SocialCommandError): string | null => {
  if (error.kind === 'not_found') return tSocial('social.request.notFound');
  if (error.kind !== 'invalid') return null;
  if (error.code === 'too_many') return tSocial('social.friends.full');
  if (error.code === 'own_code') return tSocial('social.request.own');
  return error.code === 'already_linked' ? tSocial('social.request.linked') : null;
};

export function FriendRequestScreen({ data, accountId, onSent }: FriendRequestScreenProps): ReactElement {
  const { run, busy, failure } = useSocialCommand(accountId);
  const toast = useToast();
  const [code, setCode] = useState('');
  const [shareName, setShareName] = useState(false);
  const [missing, setMissing] = useState(false);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const send = () => {
    const input = { code: code.trim(), shareName };
    setMissing(input.code === '');
    if (input.code === '') return field.current?.focus();
    void run('social_request_friend', input, (opts) => data.requestFriend(input, opts), refusal).then((ok) => {
      if (!ok) return field.current?.focus();
      toast.show({ text: tSocial('social.request.sent'), tone: 'info' }, { afterNavigation: true });
      onSent();
    });
  };
  return (
    <div className="screen social">
      <ScreenTitle>{tSocial('social.request.title')}</ScreenTitle>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <TextField
          label={tSocial('social.request.code')}
          value={code}
          inputRef={field}
          onChange={setCode}
          autoCapitalize="off"
          autoComplete="off"
          spellCheck={false}
          {...(missing ? { error: tSocial('social.request.required') } : {})}
        />
        <Checkbox label={tSocial('social.friends.shareName')} checked={shareName} onChange={setShareName} />
        {failure ? (
          <p role="alert" className="field__error">
            {failure}
          </p>
        ) : null}
        <Button variant="primary" type="submit" busy={busy}>
          {tSocial('social.request.send')}
        </Button>
      </form>
    </div>
  );
}
