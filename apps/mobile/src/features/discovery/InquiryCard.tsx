// One inquiry (Task 1069, F-078; web: InquiriesScreen's card). The trainer accepts, declines or blocks; the inquirer of
// an accepted one accepts its invitation, choosing what to share with nothing ticked (BR-027). An inquiry names no
// account; the database decides who reads and writes each one (ADR-009).
import { inquiryData, type AcceptInvitationError, type Inquiry } from '@reps/domain-discovery';
import { formatDay, t } from '@reps/i18n';
import { tS3 } from '@reps/i18n/screens-s3';
import type { AccountId } from '@reps/shared/ids';
import {
  AppText,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  StatusBanner,
  TextButton,
  TextField,
  useFormFocus,
  useSubmitErrors,
  type SubmitAttempt,
} from '@reps/ui-native';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { trainerHref } from '../routes.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { commonFailure } from './inquiry-failure.ts';

export type InquiryCardProps = {
  inquiry: Inquiry;
  accountId: AccountId;
  connectionsHref: Href;
  /** Where the trainer finds the invitation; null when the build has no such screen. */
  pendingHref: Href | null;
  /** A command starts: the result of the one before goes, so that the same text is read out again. */
  onStart: () => void;
  /** A command succeeded: the screen says so (the card may leave the list) and reads again. */
  onDone: (sent: boolean, message: string) => void;
};

/** What the card's parts share: one command at a time and one failure line. */
type Command = {
  busy: boolean;
  /** Runs one command; `send` answers the text of its failure, or null once it succeeded. */
  start: (send: () => Promise<string | null>) => void;
};

const commandFailure = (kind: string): string =>
  commonFailure(kind) ?? tS3(kind === 'not_found' ? 'discovery.inquiry.gone' : 'discovery.inquiry.failed');

export function InquiryCard(props: InquiryCardProps) {
  const { inquiry, pendingHref, connectionsHref } = props;
  const [busy, once] = useSingleFlight();
  const [failure, setFailure] = useState<string | null>(null);
  const command: Command = {
    busy,
    start: (send) =>
      once(async () => {
        props.onStart();
        setFailure(null);
        setFailure(await send());
      }),
  };
  const date = formatDay(inquiry.createdAt);
  const title = tS3(inquiry.sent ? 'discovery.inquiry.sentOn' : 'discovery.inquiry.receivedOn', { date });
  const named = (label: string) => `${label}, ${title}`;
  return (
    <Card>
      {inquiry.sent ? null : <Answer {...props} command={command} title={title} named={named} />}
      {inquiry.sent ? (
        <>
          <Head inquiry={inquiry} title={title} />
          {inquiry.profileId ? (
            <TextButton
              label={tS3('discovery.inquiry.profile')}
              accessibilityLabel={named(tS3('discovery.inquiry.profile'))}
              onPress={() => router.push(trainerHref(inquiry.profileId ?? ''))}
            />
          ) : null}
          {inquiry.invitation ? <AppText>{tS3(`discovery.inquiry.invite.${inquiry.invitation}`)}</AppText> : null}
          {inquiry.invitation === 'open' ? <Redeem {...props} command={command} /> : null}
          {inquiry.invitation === 'accepted' ? (
            <TextButton
              label={tS3('discovery.inquiry.invite.connections')}
              onPress={() => router.push(connectionsHref)}
            />
          ) : null}
        </>
      ) : inquiry.status === 'accepted' ? (
        <>
          <AppText>{tS3('discovery.inquiry.awaiting')}</AppText>
          {pendingHref ? (
            <TextButton label={tS3('discovery.inquiry.pendingLink')} onPress={() => router.push(pendingHref)} />
          ) : null}
        </>
      ) : null}
      {failure ? <StatusBanner tone="error" message={failure} /> : null}
      {inquiry.sent ? null : <Block {...props} command={command} named={named} />}
    </Card>
  );
}

function Head({
  inquiry,
  title,
  headingRef,
}: {
  inquiry: Inquiry;
  title: string;
  headingRef?: ReturnType<typeof useFormFocus>['headingRef'];
}) {
  return (
    <>
      <AppText {...(headingRef ? { ref: headingRef } : {})} accessibilityRole="header" size={18}>
        {title}
      </AppText>
      <AppText color="muted" weight="600">
        {tS3(`discovery.inquiry.status.${inquiry.status}`)}
      </AppText>
      <AppText selectable>{inquiry.message}</AppText>
    </>
  );
}

type PartProps = InquiryCardProps & { command: Command };

/** The head of a received inquiry and, while it waits, the trainer's answer to it. */
function Answer({
  inquiry,
  accountId,
  onDone,
  command,
  title,
  named,
}: PartProps & { title: string; named: (label: string) => string }) {
  const [accepting, setAccepting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [label, setLabel] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);
  // The buttons and the label form take each other's place: the screen reader follows.
  const { headingRef, openerRef } = useFormFocus(accepting ? inquiry.id : null);

  const accept = () => {
    const name = label.trim();
    if (name === '') {
      const required = tS3('discovery.inquiry.labelRequired');
      setProblem(required);
      return setAttempt({ messages: [required], field: 'label' });
    }
    command.start(async () => {
      const input = { inquiryId: inquiry.id, label: name };
      const result = await runWithPending(
        pendingKey(accountId, 'discovery_accept_inquiry', inquiry.id),
        input,
        (operationId) => inquiryData.acceptInquiry(input, { operationId, accountId }),
      );
      if (!result.ok) return commandFailure(result.error.kind);
      onDone(false, tS3('discovery.inquiry.acceptedDone'));
      return null;
    });
  };

  const decline = () =>
    command.start(async () => {
      const input = { inquiryId: inquiry.id };
      const result = await runWithPending(
        pendingKey(accountId, 'discovery_decline_inquiry', inquiry.id),
        input,
        (operationId) => inquiryData.declineInquiry(input, { operationId, accountId }),
      );
      if (!result.ok) return commandFailure(result.error.kind);
      onDone(false, tS3('discovery.inquiry.declinedDone'));
      return null;
    });

  return (
    <>
      <Head inquiry={inquiry} title={title} headingRef={headingRef} />
      {inquiry.status !== 'sent' ? null : accepting ? (
        <>
          <TextField
            ref={fieldRef('label')}
            label={tS3('discovery.inquiry.label')}
            hint={tS3('discovery.inquiry.labelHint')}
            value={label}
            onChangeText={(value) => {
              setLabel(value);
              setProblem(null);
            }}
            editable={!command.busy}
            autoComplete="off"
            returnKeyType="done"
            onSubmitEditing={accept}
            {...(problem ? { errorText: problem } : {})}
          />
          <Button label={tS3('discovery.inquiry.acceptSubmit')} disabled={command.busy} onPress={accept} />
          <Button
            variant="secondary"
            label={t('action.cancel')}
            disabled={command.busy}
            onPress={() => setAccepting(false)}
          />
        </>
      ) : (
        <>
          <Button
            ref={openerRef(inquiry.id)}
            label={tS3('discovery.inquiry.accept')}
            accessibilityLabel={named(tS3('discovery.inquiry.accept'))}
            disabled={command.busy}
            onPress={() => setAccepting(true)}
          />
          <Button
            variant="secondary"
            label={tS3('discovery.inquiry.decline')}
            accessibilityLabel={named(tS3('discovery.inquiry.decline'))}
            disabled={command.busy}
            onPress={() => setConfirming(true)}
          />
        </>
      )}
      <ConfirmDialog
        open={confirming}
        title={tS3('discovery.inquiry.declineConfirm')}
        body={tS3('discovery.inquiry.declineBody')}
        confirmLabel={tS3('discovery.inquiry.decline')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setConfirming(false);
          decline();
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

/** The trainer blocks the person who sent it, whatever its status (Task 1046). */
function Block({ inquiry, accountId, onDone, command, named }: PartProps & { named: (label: string) => string }) {
  const [confirming, setConfirming] = useState(false);
  const block = () =>
    command.start(async () => {
      const input = { inquiryId: inquiry.id };
      const result = await runWithPending(
        pendingKey(accountId, 'discovery_block_inquirer', inquiry.id),
        input,
        (operationId) => inquiryData.blockInquirer(input, { operationId, accountId }),
      );
      if (!result.ok) return commandFailure(result.error.kind);
      onDone(false, tS3('discovery.inquiry.blockedDone'));
      return null;
    });
  return (
    <>
      <TextButton
        tone="danger"
        label={tS3('discovery.inquiry.block')}
        accessibilityLabel={named(tS3('discovery.inquiry.block'))}
        disabled={command.busy}
        onPress={() => setConfirming(true)}
      />
      <ConfirmDialog
        open={confirming}
        title={tS3('discovery.inquiry.blockConfirm')}
        body={tS3('discovery.inquiry.blockBody')}
        confirmLabel={tS3('discovery.inquiry.block')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setConfirming(false);
          block();
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

const redeemFailure = (error: AcceptInvitationError): string => {
  if (error.kind === 'invitation_expired') return tS3('discovery.inquiry.invite.expired');
  if (error.kind === 'invitation_invalid') return tS3('discovery.inquiry.invite.closed');
  if (error.kind === 'already_connected') return tS3('discovery.inquiry.invite.already');
  if (error.kind === 'rate_limited') return tS3('discovery.inquiry.invite.tooMany');
  return commandFailure(error.kind);
};

/** The inquirer accepts the invitation of their accepted inquiry. */
function Redeem({ inquiry, accountId, onDone, command }: PartProps) {
  const [workouts, setWorkouts] = useState(false);
  const [nutrition, setNutrition] = useState(false);
  // The scope text of the invitation screen (OPEN-304) names the trainer, whom an inquiry does not.
  const hint = tS3('discovery.inquiry.invite.scope');
  const accept = () =>
    command.start(async () => {
      const input = { inquiryId: inquiry.id, shareWorkouts: workouts, shareNutrition: nutrition };
      const result = await runWithPending(
        pendingKey(accountId, 'discovery_accept_invitation', inquiry.id),
        input,
        (operationId) => inquiryData.acceptInvitation(input, { operationId, accountId }),
      );
      if (!result.ok) return redeemFailure(result.error);
      onDone(true, tS3('discovery.inquiry.invite.done'));
      return null;
    });
  return (
    <>
      <AppText weight="600">{t('inv.nothingShared')}</AppText>
      <Checkbox
        label={t('inv.shareWorkouts')}
        hint={hint}
        checked={workouts}
        onChange={setWorkouts}
        disabled={command.busy}
      />
      <Checkbox
        label={t('inv.shareFood')}
        hint={hint}
        checked={nutrition}
        onChange={setNutrition}
        disabled={command.busy}
      />
      <Button label={t('inv.accept')} disabled={command.busy} onPress={accept} />
    </>
  );
}
