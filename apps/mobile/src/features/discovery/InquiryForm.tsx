// The inquiry form under a published profile (Task 1069, F-078; web: InquiryForm). It is not shown on the own profile,
// and while an inquiry to this profile waits for an answer it says so in place of the form. The database decides what may
// be sent (ADR-009).
import { discoveryData, INQUIRY_MAX, inquiryData } from '@reps/domain-discovery';
import { tS3 } from '@reps/i18n/screens-s3';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import {
  Button,
  Card,
  StatusBanner,
  TextButton,
  TextField,
  useSubmitErrors,
  type SubmitAttempt,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useAccount } from '../../session/session.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { INQUIRIES_HREF } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { commonFailure } from './inquiry-failure.ts';
import { useReadOnce } from './use-discovery-read.ts';

export function InquiryForm({ profileId }: { profileId: Uuid }) {
  const { id: accountId } = useAccount();
  const read = useCallback(async () => {
    const own = await discoveryData.getOwnProfile({ accountId });
    if (!own.ok) return own;
    if (own.value?.profileId === profileId) return ok('own' as const);
    const listed = await inquiryData.listInquiries();
    if (!listed.ok) return listed;
    const waiting = listed.value.some((q) => q.sent && q.profileId === profileId && q.status === 'sent');
    return ok(waiting ? ('waiting' as const) : ('open' as const));
  }, [accountId, profileId]);
  const [state, reload] = useReadOnce(read);
  if (state.status === 'loading') return <LoadingLine quiet />;
  if (state.status === 'error') return <RetryBlock error={state.error} onRetry={reload} />;
  if (state.value === 'own') return null;
  return <Send accountId={accountId} profileId={profileId} waiting={state.value === 'waiting'} />;
}

function Send({ accountId, profileId, waiting }: { accountId: AccountId; profileId: Uuid; waiting: boolean }) {
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, once] = useSingleFlight();
  const [sent, setSent] = useState(false);
  useConfirmLeave(!sent && !waiting && message.trim() !== '');

  const submit = async () => {
    const text = message.trim();
    const invalid =
      text === ''
        ? tS3('discovery.inquiry.send.required')
        : [...text].length > INQUIRY_MAX
          ? tS3('discovery.inquiry.tooLong', { max: String(INQUIRY_MAX) })
          : null;
    setProblem(invalid);
    setFailure(null);
    if (invalid) return setAttempt({ messages: [invalid], field: 'message' });
    const input = { profileId, message: text };
    const result = await runWithPending(
      pendingKey(accountId, 'discovery_send_inquiry', profileId),
      input,
      (operationId) => inquiryData.sendInquiry(input, { operationId, accountId }),
    );
    if (result.ok) return setSent(true);
    setFailure(
      commonFailure(result.error.kind) ??
        tS3(result.error.kind === 'not_found' ? 'discovery.inquiry.send.closed' : 'discovery.inquiry.send.failed'),
    );
  };

  return (
    <Card title={tS3('discovery.inquiry.send.title')}>
      {sent || waiting ? (
        <StatusBanner message={tS3(sent ? 'discovery.inquiry.send.done' : 'discovery.inquiry.send.pending')} />
      ) : (
        <>
          <TextField
            ref={fieldRef('message')}
            label={tS3('discovery.inquiry.send.message')}
            hint={tS3('discovery.inquiry.send.hint')}
            value={message}
            onChangeText={(value) => {
              setMessage(value);
              setProblem(null);
            }}
            multiline
            editable={!busy}
            {...(problem ? { errorText: problem } : {})}
          />
          {failure ? <StatusBanner tone="error" message={failure} /> : null}
          <Button label={tS3('discovery.inquiry.send.submit')} disabled={busy} onPress={() => once(submit)} />
        </>
      )}
      <TextButton label={tS3('discovery.inquiry.link')} onPress={() => router.push(INQUIRIES_HREF)} />
    </Card>
  );
}
