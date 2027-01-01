// The client's due questionnaire on SCR-010 (Task 461, F-073): one card per questionnaire whose last due date has no
// answer and no skip; answering or skipping removes it. Blank answers are allowed (stored as "not answered"). A read
// that fails keeps the cards already shown; before the first successful read it shows a retry line.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { newOperationId } from '@reps/backend';
import { commandText } from '@reps/app-core/coaching';
import { t } from '@reps/i18n';
import type { AccountId, OperationId } from '@reps/shared/ids';
import { civilDateAt, type CivilDate, deviceZone } from '@reps/shared/time';
import {
  ANSWER_LENGTH_MAX,
  answerStatus,
  latestDueDate,
  type CoachingQuestionnaire,
  type Questionnaire,
} from '../domains/coaching/index.ts';
import {
  Button,
  Dialog,
  Icon,
  readFailureText,
  ReadError,
  TextField,
  useFocusWhenLost,
  useToast,
  HeroImage,
} from '../ui-kit/index.ts';
import { useServices } from './services.tsx';

type Due = { questionnaire: Questionnaire; dueDate: CivilDate; trainer: string };

export function QuestionnairePrompt(): ReactElement | null {
  const { account, now, data } = useServices();
  const [due, setDue] = useState<Due[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(0);
  // What has been read once: the list, and each relationship's answers.
  const read = useRef(new Set<string>());
  const accountId = account?.id ?? null;
  const source = data.questionnaire;
  // The answered or skipped card takes the focused control with it.
  useFocusWhenLost(done, () => document.querySelector<HTMLElement>('h1'));

  useEffect(() => {
    if (!accountId || !source) return;
    let live = true;
    void (async () => {
      const listed = await source.listMyQuestionnaires(accountId);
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
        data.consent.listMyConnections(),
        Promise.all(
          listed.value.map(async (questionnaire) => ({
            questionnaire,
            answers: await source.listAnswers(questionnaire.relationshipId),
          })),
        ),
      ]);
      const today = civilDateAt(now(), data.zone ?? deviceZone());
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
  }, [accountId, source, data, now, attempt]);

  if (!accountId || !source) return null;
  return (
    <>
      {failed ? <ReadError text={readFailureText(undefined)} onRetry={() => setAttempt((n) => n + 1)} /> : null}
      {due.map((item) => (
        <DueCard
          // Not keyed by due date: a weekday change during a reload must not remount the card and drop typed text.
          key={item.questionnaire.relationshipId}
          item={item}
          source={source}
          accountId={accountId}
          onDone={() => {
            setDue((all) => all.filter((other) => other !== item));
            setDone((n) => n + 1);
          }}
          onStale={() => setAttempt((n) => n + 1)}
        />
      ))}
    </>
  );
}

function DueCard({
  item,
  source,
  accountId,
  onDone,
  onStale,
}: {
  item: Due;
  source: CoachingQuestionnaire;
  accountId: AccountId;
  onDone(): void;
  onStale(): void;
}): ReactElement {
  const toast = useToast();
  const { questionnaire, dueDate, trainer } = item;
  const relationshipId = questionnaire.relationshipId;
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<string[]>(() => questionnaire.questions.map(() => ''));
  // One id per payload, kept while the answer is unknown (ADR-010).
  const [answerId, setAnswerId] = useState<OperationId>(newOperationId);
  const [skipId, setSkipId] = useState<OperationId>(newOperationId);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const finish = (result: Awaited<ReturnType<CoachingQuestionnaire['answer']>>, saved: boolean): void => {
    setSending(false);
    if (result.ok) {
      if (saved) toast.show({ text: t('coaching.questionnaire.saved'), tone: 'info' });
      onDone();
      return;
    }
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
    if (filled.every((text) => text.trim() === '')) {
      setMessage(t('coaching.questionnaire.blankAll'));
      return;
    }
    if (filled.some((text) => [...text.trim()].length > ANSWER_LENGTH_MAX)) {
      setMessage(t('coaching.questionnaire.answerTooLong'));
      return;
    }
    setSending(true);
    setMessage(null);
    void source
      .answer(
        { relationshipId, dueDate, answers: filled, baseRevision: questionnaire.revision },
        { operationId: answerId, accountId },
      )
      .then((result) => finish(result, true));
  };

  const skip = (): void => {
    if (sending) return;
    setSending(true);
    setMessage(null);
    void source.skip({ relationshipId, dueDate }, { operationId: skipId, accountId }).then((r) => finish(r, false));
  };

  const error = message ? (
    <p className="field__error" role="alert">
      {message}
    </p>
  ) : null;

  return (
    <section className="card" aria-label={t('coaching.questionnaire.heading')}>
      <p>{t('coaching.questionnaire.due', { trainer })}</p>
      <Button variant="secondary" onPress={() => setOpen(true)}>
        {t('coaching.questionnaire.open')}
      </Button>
      <Button variant="text" onPress={skip} busy={sending && !open}>
        {t('coaching.questionnaire.skip')}
      </Button>
      {open ? null : error}
      {open ? (
        <Dialog
          title={t('coaching.questionnaire.heading')}
          open
          onClose={() => setOpen(false)}
          hideClose
          media={
            <div className="questionnaire__media">
              <HeroImage art="chestionar-saptamanal" variant="thumb" />
            </div>
          }
          footer={
            <>
              <Button variant="primary" onPress={send} busy={sending}>
                {t('coaching.questionnaire.send')}
              </Button>
              <Button variant="secondary" onPress={() => setOpen(false)}>
                {t('action.cancel')}
              </Button>
              <Button variant="text" onPress={skip} locked={sending}>
                {t('coaching.questionnaire.skip')}
              </Button>
            </>
          }
        >
          <p className="questionnaire__due">{t('coaching.questionnaire.due', { trainer })}</p>
          <p className="questionnaire__info">
            <Icon name="info" />
            <span>{t('coaching.questionnaire.blankHint')}</span>
          </p>
          {questionnaire.questions.map((question, i) => (
            <TextField
              key={i}
              label={question}
              value={answers[i] ?? ''}
              onChange={(text) => {
                setAnswers((all) => all.map((old, j) => (j === i ? text : old)));
                setAnswerId(newOperationId());
                setMessage(null);
              }}
              multiline
              readOnly={sending}
              placeholder={t('coaching.questionnaire.placeholder')}
            />
          ))}
          {error}
        </Dialog>
      ) : null}
    </section>
  );
}
