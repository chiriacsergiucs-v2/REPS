// How the phone reaches a trainer's profile while trainer search is not selected (Task 1069): paste the link received
// from the trainer, or its bare id.
import { tS3 } from '@reps/i18n/screens-s3';
import { Button, Card, TextField, useSubmitErrors, type SubmitAttempt } from '@reps/ui-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { trainerHref } from '../routes.ts';
import { profileIdFrom } from './profile-link.ts';

export function OpenProfileCard() {
  const [link, setLink] = useState('');
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);
  const [invalid, setInvalid] = useState(false);

  const open = () => {
    const profileId = profileIdFrom(link);
    setInvalid(profileId === null);
    if (profileId === null) {
      return setAttempt({ messages: [tS3('discovery.inquiry.open.invalid')], field: 'link' });
    }
    router.push(trainerHref(profileId));
  };

  return (
    <Card title={tS3('discovery.inquiry.open.title')}>
      <TextField
        ref={fieldRef('link')}
        label={tS3('discovery.inquiry.open.link')}
        hint={tS3('discovery.inquiry.open.hint')}
        value={link}
        onChangeText={(value) => {
          setLink(value);
          setInvalid(false);
        }}
        autoCapitalize="none"
        autoComplete="off"
        keyboardType="url"
        returnKeyType="go"
        onSubmitEditing={open}
        {...(invalid ? { errorText: tS3('discovery.inquiry.open.invalid') } : {})}
      />
      <Button variant="secondary" label={tS3('discovery.inquiry.open.submit')} onPress={open} />
    </Card>
  );
}
