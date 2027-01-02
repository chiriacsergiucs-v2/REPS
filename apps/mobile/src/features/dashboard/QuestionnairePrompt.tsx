// The client's due questionnaire on the journal (web: app/QuestionnairePrompt.tsx; Task 461, F-073): one card per
// questionnaire whose last due date has no answer and no skip; answering or skipping removes it. Blank answers are
// allowed (stored as "not answered"). A read that fails keeps the cards already shown.
import { commandText } from '@reps/app-core/coaching';
import { consentData } from '@reps/domain-consent';
import {
  ANSWER_LENGTH_MAX,
  answerStatus,
  coachingQuestionnaire,
  latestDueDate,
  type Questionnaire,
} from '@reps/domain-coaching';
import { t } from '@reps/i18n';
import type { AccountId, OperationId } from '@reps/shared/ids';
import { civilDateAt, deviceZone, type CivilDate } from '@reps/shared/time';
import {
  AppText,
  BottomSheet,
  Button,
  Card,
  HeroImage,
  Icon,
  StatusBanner,
  TextButton,
  TextField,
  useTheme,
} from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { newOperationId } from '../../platform/commands.ts';
import { nowInstant } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { useRefocus } from '../use-refocus.ts';

type Due = { questionnaire: Questionnaire; dueDate: CivilDate; trainer: string };

export function QuestionnairePrompt({ accountId }: { accountId: AccountId }) {
  const [due, setDue] = useState<Due[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  // What has been read once: the list, and each relationship's answers.
  const read = useRef(new Set<string>());
  useRefocus(() => setAttempt((n) => n + 1));

  useEffect(() => {
    let live = true;
    void (async () => {
      const listed = await coachingQuestionnaire.listMyQuestionnaires(accountId);
      if (!listed.ok) {
        if (live) setFailed(!read.current.has('list'));
        return;
      }
      read.current.add('list');
      if (listed.value.length === 0) {
        if (live) {
          setDue([]);
          setFailed(false);
        }
        return;
      }
      const [connections, answered] = await Promise.all([
        consentData.listMyConnections(),
        Promise.all(
          listed.value.map(async (questionnaire) => ({
            questionnaire,
            answers: await coachingQuestionnaire.listAnswers(questionnaire.relationshipId),
          })),
        ),
      ]);
      const today = civilDateAt(nowInstant(), deviceZone());
      const found: Due[] = [];
      const unread = new Set<string>();
      for (const { questionnaire, answers } of answered) {
        const dueDate = latestDueDate(questionnaire.weekday, today);
        if (!answers.ok) {
          unread.add(questionnaire.relationshipId);
          continue;
        }
        read.current.add(questionnaire.relationshipId);
        if (answerStatus(answers.value.find((a) => a.dueDate === dueDate) ?? null) !== 'unanswered') continue;
        const pair = connections.ok
          ? connections.value.find((c) => c.relationshipId === questionnaire.relationshipId)
          : undefined;
        found.push({
          questionnaire,
          dueDate,
          trainer: pair?.trainerName ?? pair?.trainerEmail ?? t('coaching.questionnaire.trainer'),
        });
      }
      if (!live) return;
      // A card whose answers could not be read again stays.
      setDue((all) => [...found, ...all.filter((item) => unread.has(item.questionnaire.relationshipId))]);
      setFailed([...unread].some((id) => !read.current.has(id)));
    })();
    return () => {
      live = false;
    };
  }, [accountId, attempt]);

  return (
    <>
      {failed ? <RetryBlock onRetry={() => setAttempt((n) => n + 1)} /> : null}
      {due.map((item) => (
        <DueCard
          // Not keyed by due date: a weekday change during a reload must not remount the card and drop typed text.
          key={item.questionnaire.relationshipId}
          item={item}
          accountId={accountId}
          onDone={() => setDue((all) => all.filter((other) => other !== item))}
          onStale={() => setAttempt((n) => n + 1)}
        />
      ))}
    </>
  );
}

function DueCard({
  item,
  accountId,
  onDone,
  onStale,
}: {
  item: Due;
  accountId: AccountId;
  onDone(): void;
  onStale(): void;
}) {
  const theme = useTheme();
  const { questionnaire, dueDate, trainer } = item;
  const relationshipId = questionnaire.relationshipId;
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<string[]>(() => questionnaire.questions.map(() => ''));
  // One id per payload, kept while the answer is unknown (ADR-010).
  const [answerId, setAnswerId] = useState<OperationId>(newOperationId);
  const [skipId, setSkipId] = useState<OperationId>(newOperationId);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const finish = (result: Awaited<ReturnType<typeof coachingQuestionnaire.answer>>): void => {
    setSending(false);
    if (result.ok) return onDone();
    const e = result.error;
    if (e.kind === 'unconfirmed') setMessage(t('state.unconfirmed'));
    else if (e.kind === 'stale_revision') {
      setMessage(t('coaching.questionnaire.stale'));
      // The refusal is stored under the sent id, and the next send carries another revision.
      setAnswerId(newOperationId());
      setSkipId(newOperationId());
      onStale();
    } else if ((e as { kind: string }).kind === 'consent_required') setMessage(t('consent.required'));
    else setMessage(e.kind === 'invalid' ? t('error.generic') : commandText(e));
  };

  const send = (): void => {
    if (sending) return;
    // A reload after a stale answer can change the number of questions; typed answers stay by position.
    const filled = questionnaire.questions.map((_, i) => answers[i] ?? '');
    if (filled.every((text) => text.trim() === '')) return setMessage(t('coaching.questionnaire.blankAll'));
    if (filled.some((text) => [...text.trim()].length > ANSWER_LENGTH_MAX)) {
      return setMessage(t('coaching.questionnaire.answerTooLong'));
    }
    setSending(true);
    setMessage(null);
    void coachingQuestionnaire
      .answer(
        { relationshipId, dueDate, answers: filled, baseRevision: questionnaire.revision },
        { operationId: answerId, accountId },
      )
      .then(finish);
  };

  const skip = (): void => {
    if (sending) return;
    setSending(true);
    setMessage(null);
    void coachingQuestionnaire.skip({ relationshipId, dueDate }, { operationId: skipId, accountId }).then(finish);
  };

  return (
    <Card title={t('coaching.questionnaire.heading')}>
      <AppText>{t('coaching.questionnaire.due', { trainer })}</AppText>
      <Button variant="secondary" label={t('coaching.questionnaire.open')} onPress={() => setOpen(true)} />
      <Button variant="secondary" label={t('coaching.questionnaire.skip')} disabled={sending} onPress={skip} />
      {message && !open ? <StatusBanner tone="error" message={message} /> : null}
      <BottomSheet
        open={open}
        title={t('coaching.questionnaire.heading')}
        media={
          <View style={{ borderRadius: theme.radius.pill, overflow: 'hidden' }}>
            <HeroImage art="chestionar-saptamanal" variant="thumb" />
          </View>
        }
        closeOnBackdrop={answers.every((a) => a === '')}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button label={t('coaching.questionnaire.send')} disabled={sending} onPress={send} />
            <Button variant="secondary" label={t('action.cancel')} onPress={() => setOpen(false)} />
            <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
              <TextButton tone="ink" label={t('coaching.questionnaire.skip')} disabled={sending} onPress={skip} />
            </View>
          </>
        }
      >
        <AppText align="center">{t('coaching.questionnaire.due', { trainer })}</AppText>
        <View
          style={{
            flexDirection: 'row',
            gap: theme.spacing.space2,
            padding: theme.spacing.space4,
            borderRadius: theme.radius.md,
            backgroundColor: `${theme.colors.muted}14`,
          }}
        >
          <Icon name="info" color={theme.colors.focus} />
          <View style={{ flex: 1 }}>
            <AppText color="muted">{t('coaching.questionnaire.blankHint')}</AppText>
          </View>
        </View>
        {questionnaire.questions.map((question, i) => (
          <TextField
            key={i}
            label={question}
            value={answers[i] ?? ''}
            multiline
            placeholder={t('coaching.questionnaire.placeholder')}
            editable={!sending}
            onChangeText={(text) => {
              setAnswers((all) => all.map((old, j) => (j === i ? text : old)));
              setAnswerId(newOperationId());
              setMessage(null);
            }}
          />
        ))}
        {message ? <StatusBanner tone="error" message={message} /> : null}
      </BottomSheet>
    </Card>
  );
}
