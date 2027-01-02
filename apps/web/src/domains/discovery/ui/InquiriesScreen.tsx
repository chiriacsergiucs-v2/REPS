// SCR-145 Inquiries (Task 504, F-078): the received ones, which the trainer accepts, declines or blocks the sender of
// (Task 1046), and the sent ones with their status. The inquirer of an accepted inquiry accepts its invitation here,
// choosing what to share with nothing ticked (BR-027). An inquiry names no account; the database decides who reads and
// writes each one (ADR-009).
import { useCallback, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { formatDay, t } from '@reps/i18n';
import { tS3 } from '@reps/i18n/screens-s3';
import type { AcceptInvitationError, InquiryCommandError, InquiryData } from '@reps/domain-discovery/data';
import type { Inquiry } from '@reps/domain-discovery/model';
import type { AccountId } from '@reps/shared/ids';
import {
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  StatusTag,
  TextField,
  useFocusAfterRemoval,
  useFocusWhenLost,
  useLoad,
  useToast,
} from '../../../ui-kit/index.ts';
import { commonFailure } from './inquiry-failure.ts';
import './discovery.css';

export interface InquiriesScreenProps {
  data: InquiryData;
  accountId: AccountId;
  profileHref: (profileId: string) => string;
  connectionsHref: string;
  /** The trainer search, the next step when nothing was sent; absent when the build has no search. */
  searchHref?: string | null;
  /** SCR-041, where the trainer finds the invitation; null when the build has no such screen. */
  pendingHref: string | null;
}

export function InquiriesScreen(props: InquiriesScreenProps): ReactElement {
  const { data } = props;
  const [list, reload] = useLoad(useCallback(() => data.listInquiries(), [data]));
  const received = useRef<HTMLHeadingElement>(null);
  const watchRemoval = useFocusAfterRemoval();
  // A block takes every inquiry of that person off the list: the next one, else the heading, takes the focus.
  const beforeBlock = (card: Element | null) => watchRemoval(card, () => received.current);
  return (
    <div className="screen discovery">
      <ScreenTitle>{tS3('discovery.inquiry.title')}</ScreenTitle>
      {list.status === 'loading' ? <LoadingState rows={3} /> : null}
      {list.status === 'error' ? <ReadError text={readFailureText(list.error)} onRetry={reload} /> : null}
      {list.status === 'ready'
        ? ([false, true] as const).map((sent) => {
            const rows = list.value.filter((q) => q.sent === sent);
            return (
              <section
                key={String(sent)}
                // Each inquiry is a card of its own: the section is one only while it has none.
                className={rows.length === 0 ? 'card discovery__section' : 'discovery__section'}
              >
                <h2 {...(sent ? {} : { ref: received, tabIndex: -1 })}>
                  {tS3(sent ? 'discovery.inquiry.sent' : 'discovery.inquiry.received')}
                </h2>
                {rows.length === 0 ? (
                  <EmptyState
                    text={tS3(sent ? 'discovery.inquiry.sentEmpty' : 'discovery.inquiry.receivedEmpty')}
                    action={
                      sent && props.searchHref ? (
                        <a className="link" href={props.searchHref}>
                          {t('account.trainerSearch')}
                        </a>
                      ) : null
                    }
                  />
                ) : (
                  <ul className="discovery__list discovery__section">
                    {rows.map((inquiry) => (
                      <li key={inquiry.id}>
                        <InquiryCard {...props} inquiry={inquiry} reload={reload} beforeBlock={beforeBlock} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })
        : null}
    </div>
  );
}

type CardProps = InquiriesScreenProps & {
  inquiry: Inquiry;
  reload: () => void;
  beforeBlock: (card: Element | null) => void;
};

const STATUS_TONE = { sent: 'info', accepted: 'ok', declined: 'neutral' } as const;

function InquiryCard(props: CardProps): ReactElement {
  const { inquiry, profileHref, pendingHref, connectionsHref } = props;
  const status = useRef<HTMLParagraphElement>(null);
  // An answer removes the buttons that held the focus: the status takes it.
  useFocusWhenLost(`${inquiry.status}:${inquiry.invitation ?? ''}`, () => status.current);
  const date = formatDay(inquiry.createdAt);
  return (
    <Card>
      <div className="discovery__section">
        <h3>{tS3(inquiry.sent ? 'discovery.inquiry.sentOn' : 'discovery.inquiry.receivedOn', { date })}</h3>
        <p ref={status} tabIndex={-1}>
          <StatusTag tone={STATUS_TONE[inquiry.status]} text={tS3(`discovery.inquiry.status.${inquiry.status}`)} />
        </p>
        <p className="discovery__text">{inquiry.message}</p>
        {inquiry.sent && inquiry.profileId ? (
          <a className="link link--standalone" href={profileHref(inquiry.profileId)}>
            {tS3('discovery.inquiry.profile')}
          </a>
        ) : null}
        {!inquiry.sent && inquiry.status === 'sent' ? <Answer {...props} /> : null}
        {!inquiry.sent && inquiry.status === 'accepted' ? (
          <>
            <p>{tS3('discovery.inquiry.awaiting')}</p>
            {pendingHref ? (
              <a className="link link--standalone" href={pendingHref}>
                {tS3('discovery.inquiry.pendingLink')}
              </a>
            ) : null}
          </>
        ) : null}
        {inquiry.sent && inquiry.invitation ? (
          <>
            <p>{tS3(`discovery.inquiry.invite.${inquiry.invitation}`)}</p>
            {inquiry.invitation === 'open' ? <Redeem {...props} /> : null}
            {inquiry.invitation === 'accepted' ? (
              <a className="link link--standalone" href={connectionsHref}>
                {tS3('discovery.inquiry.invite.connections')}
              </a>
            ) : null}
          </>
        ) : null}
        {!inquiry.sent ? <BlockSender {...props} /> : null}
      </div>
    </Card>
  );
}

const answerFailure = (kind: InquiryCommandError['kind']): string =>
  commonFailure(kind) ?? tS3(kind === 'not_found' ? 'discovery.inquiry.gone' : 'discovery.inquiry.failed');

/** The trainer blocks whoever sent a received inquiry, in any status. */
function BlockSender({ data, accountId, inquiry, reload, beforeBlock }: CardProps): ReactElement {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const actions = useRef<HTMLDivElement>(null);

  const block = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    const input = { inquiryId: inquiry.id };
    const result = await runWithPending(pendingKey(accountId, 'discovery_block_inquirer'), input, (operationId) =>
      data.blockInquirer(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (result.ok) {
      toast.show({ text: tS3('discovery.inquiry.blockedDone'), tone: 'ok' });
      beforeBlock(actions.current?.closest('li') ?? null);
      reload();
      return;
    }
    setFailure(answerFailure(result.error.kind));
  };

  return (
    <>
      <div ref={actions} className="discovery__actions">
        <Button variant="secondary" busy={busy} onPress={() => setConfirming(true)}>
          {tS3('discovery.inquiry.block')}
        </Button>
      </div>
      {failure ? (
        <p className="field__error" role="alert">
          {failure}
        </p>
      ) : null}
      <ConfirmDialog
        open={confirming}
        title={tS3('discovery.inquiry.blockConfirm')}
        body={tS3('discovery.inquiry.blockBody')}
        confirmLabel={tS3('discovery.inquiry.block')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setConfirming(false);
          void block();
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

/** The trainer's answer to a waiting inquiry. */
function Answer({ data, accountId, inquiry, reload }: CardProps): ReactElement {
  const toast = useToast();
  const [accepting, setAccepting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [label, setLabel] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const actions = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  // The buttons and the label form take each other's place.
  useFocusWhenLost(accepting, () => (accepting ? field.current : actions.current?.querySelector('button')));

  const answer = async (kind: 'accept' | 'decline') => {
    if (inFlight.current) return;
    const name = label.trim();
    if (kind === 'accept' && name === '') {
      setProblem(tS3('discovery.inquiry.labelRequired'));
      field.current?.focus();
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    const input = { inquiryId: inquiry.id, label: name };
    const result =
      kind === 'accept'
        ? await runWithPending(pendingKey(accountId, 'discovery_accept_inquiry'), input, (operationId) =>
            data.acceptInquiry(input, { operationId, accountId }),
          )
        : await runWithPending(pendingKey(accountId, 'discovery_decline_inquiry'), input, (operationId) =>
            data.declineInquiry({ inquiryId: inquiry.id }, { operationId, accountId }),
          );
    inFlight.current = false;
    setBusy(false);
    if (result.ok) {
      toast.show({
        text: tS3(kind === 'accept' ? 'discovery.inquiry.acceptedDone' : 'discovery.inquiry.declinedDone'),
        tone: 'ok',
      });
      reload();
      return;
    }
    setFailure(answerFailure(result.error.kind));
  };

  return (
    <>
      {accepting ? (
        <form
          className="discovery__section"
          noValidate
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void answer('accept');
          }}
        >
          <TextField
            label={tS3('discovery.inquiry.label')}
            hint={tS3('discovery.inquiry.labelHint')}
            value={label}
            onChange={(value) => {
              setLabel(value);
              setProblem(null);
            }}
            inputRef={field}
            readOnly={busy}
            {...(problem ? { error: problem } : {})}
          />
          <div className="discovery__actions">
            <Button variant="primary" type="submit" busy={busy}>
              {tS3('discovery.inquiry.acceptSubmit')}
            </Button>
            <Button variant="secondary" locked={busy} onPress={() => setAccepting(false)}>
              {t('action.cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <div ref={actions} className="discovery__actions discovery__actions--stack">
          <Button variant="primary" locked={busy} onPress={() => setAccepting(true)}>
            {tS3('discovery.inquiry.accept')}
          </Button>
          <Button variant="secondary" busy={busy} onPress={() => setConfirming(true)}>
            {tS3('discovery.inquiry.decline')}
          </Button>
        </div>
      )}
      {failure ? (
        <p className="field__error" role="alert">
          {failure}
        </p>
      ) : null}
      <ConfirmDialog
        open={confirming}
        title={tS3('discovery.inquiry.declineConfirm')}
        body={tS3('discovery.inquiry.declineBody')}
        confirmLabel={tS3('discovery.inquiry.decline')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setConfirming(false);
          void answer('decline');
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

const redeemFailure = (error: AcceptInvitationError): string => {
  const common = commonFailure(error.kind);
  if (common) return common;
  if (error.kind === 'invitation_expired') return tS3('discovery.inquiry.invite.expired');
  if (error.kind === 'invitation_invalid') return tS3('discovery.inquiry.invite.closed');
  if (error.kind === 'already_connected') return tS3('discovery.inquiry.invite.already');
  if (error.kind === 'rate_limited') return tS3('discovery.inquiry.invite.tooMany');
  return tS3(error.kind === 'not_found' ? 'discovery.inquiry.gone' : 'discovery.inquiry.failed');
};

/** The inquirer accepts the invitation of their accepted inquiry. */
function Redeem({ data, accountId, inquiry, reload }: CardProps): ReactElement {
  const toast = useToast();
  const [workouts, setWorkouts] = useState(false);
  const [nutrition, setNutrition] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const accept = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    const input = { inquiryId: inquiry.id, shareWorkouts: workouts, shareNutrition: nutrition };
    const result = await runWithPending(pendingKey(accountId, 'discovery_accept_invitation'), input, (operationId) =>
      data.acceptInvitation(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (result.ok) {
      toast.show({ text: tS3('discovery.inquiry.invite.done'), tone: 'ok' });
      reload();
      return;
    }
    setFailure(redeemFailure(result.error));
  };
  // The scope text of the invitation screen (OPEN-304) names the trainer, whom an inquiry does not.
  const hint = tS3('discovery.inquiry.invite.scope');

  return (
    <>
      <fieldset className="discovery__choices">
        <legend>{t('inv.nothingShared')}</legend>
        <Checkbox label={t('inv.shareWorkouts')} checked={workouts} onChange={setWorkouts} hint={hint} locked={busy} />
        <Checkbox label={t('inv.shareFood')} checked={nutrition} onChange={setNutrition} hint={hint} locked={busy} />
      </fieldset>
      {failure ? (
        <p className="field__error" role="alert">
          {failure}
        </p>
      ) : null}
      <div className="discovery__actions">
        <Button variant="primary" busy={busy} onPress={() => void accept()}>
          {t('inv.accept')}
        </Button>
      </div>
    </>
  );
}
