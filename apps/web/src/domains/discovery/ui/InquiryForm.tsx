// The inquiry send form on SCR-122 (Task 504, F-078, SCR-145). It is not shown on the own profile, and while an inquiry
// to this profile waits for an answer it says so in place of the form. The database decides what may be sent (ADR-009).
import { useCallback, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { tS3 } from '@reps/i18n/screens-s3';
import type { DiscoveryData, InquiryData } from '@reps/domain-discovery/data';
import { INQUIRY_MAX } from '@reps/domain-discovery/model';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import {
  Button,
  LoadingState,
  ReadError,
  readFailureText,
  TextField,
  useDiscardGuard,
  useFocusRefusal,
  useFocusWhenLost,
  useLoad,
} from '../../../ui-kit/index.ts';
import { commonFailure } from './inquiry-failure.ts';

export interface InquiryFormProps {
  data: InquiryData;
  profiles: DiscoveryData;
  accountId: AccountId;
  profileId: Uuid;
  inquiriesHref: string;
}

export function InquiryForm({ data, profiles, accountId, profileId, inquiriesHref }: InquiryFormProps) {
  const read = useCallback(async () => {
    const own = await profiles.getOwnProfile({ accountId });
    if (!own.ok) return own;
    if (own.value?.profileId === profileId) return ok('own' as const);
    const listed = await data.listInquiries();
    if (!listed.ok) return listed;
    const waiting = listed.value.some((q) => q.sent && q.profileId === profileId && q.status === 'sent');
    return ok(waiting ? ('waiting' as const) : ('open' as const));
  }, [data, profiles, accountId, profileId]);
  // No refetch on focus: it could swap the form away while a message is being typed.
  const [state, reload] = useLoad(read, { refocus: false });
  if (state.status === 'loading') return <LoadingState rows={2} />;
  if (state.status === 'error') return <ReadError text={readFailureText(state.error)} onRetry={reload} />;
  if (state.value === 'own') return null;
  return (
    <Send
      data={data}
      accountId={accountId}
      profileId={profileId}
      inquiriesHref={inquiriesHref}
      waiting={state.value === 'waiting'}
    />
  );
}

function Send({
  data,
  accountId,
  profileId,
  inquiriesHref,
  waiting,
}: Omit<InquiryFormProps, 'profiles'> & { waiting: boolean }): ReactElement {
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const inFlight = useRef(false);
  const status = useRef<HTMLParagraphElement>(null);
  const [box, refused] = useFocusRefusal<HTMLFormElement>();
  // The form leaves once sent: the status line takes the focus its button held.
  useFocusWhenLost(sent, () => status.current);
  const discard = useDiscardGuard(!sent && !waiting && message.trim() !== '');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    const text = message.trim();
    const invalid =
      text === ''
        ? tS3('discovery.inquiry.send.required')
        : [...text].length > INQUIRY_MAX
          ? tS3('discovery.inquiry.tooLong', { max: String(INQUIRY_MAX) })
          : null;
    setProblem(invalid);
    setFailure(null);
    if (invalid) return refused();
    inFlight.current = true;
    setBusy(true);
    const input = { profileId, message: text };
    const result = await runWithPending(
      pendingKey(accountId, 'discovery_send_inquiry', profileId),
      input,
      (operationId) => data.sendInquiry(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (result.ok) return setSent(true);
    setFailure(
      commonFailure(result.error.kind) ??
        tS3(result.error.kind === 'not_found' ? 'discovery.inquiry.send.closed' : 'discovery.inquiry.send.failed'),
    );
  };

  return (
    <section className="discovery__section">
      <h2>{tS3('discovery.inquiry.send.title')}</h2>
      {sent || waiting ? (
        <p ref={status} tabIndex={-1} role="status">
          {tS3(sent ? 'discovery.inquiry.send.done' : 'discovery.inquiry.send.pending')}
        </p>
      ) : (
        <form ref={box} className="discovery__section" noValidate onSubmit={(event) => void submit(event)}>
          <TextField
            label={tS3('discovery.inquiry.send.message')}
            hint={tS3('discovery.inquiry.send.hint')}
            value={message}
            onChange={(value) => {
              setMessage(value);
              setProblem(null);
            }}
            multiline
            readOnly={busy}
            {...(problem ? { error: problem } : {})}
          />
          {failure ? (
            <p className="field__error" role="alert">
              {failure}
            </p>
          ) : null}
          <div className="discovery__actions">
            <Button variant="primary" type="submit" busy={busy}>
              {tS3('discovery.inquiry.send.submit')}
            </Button>
          </div>
        </form>
      )}
      <a className="link link--standalone" href={inquiriesHref}>
        {tS3('discovery.inquiry.link')}
      </a>
      {discard}
    </section>
  );
}
