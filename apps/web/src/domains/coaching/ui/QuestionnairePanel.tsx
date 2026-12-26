// The trainer's questionnaire of one pair on SCR-042 (Task 461, F-073): the questions, one per line, and the weekday.
// No answer is read here: the database gives the trainer none (no read rule is decided yet).
import { useCallback, useState, type ReactElement } from 'react';
import { newOperationId } from '@reps/backend';
import type { CoachingQuestionnaire, Questionnaire } from '@reps/domain-coaching';
import { LOCALE, t } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { IsoWeekday } from '@reps/shared/time';
import {
  Button,
  ChoiceGroup,
  Dialog,
  LoadingState,
  readFailureText,
  ReadError,
  TextField,
  useLoad,
} from '../../../ui-kit/index.ts';
import { commandText } from './shared.ts';
import './coaching.css';

/** 2024-01-01 is a Monday, so day `n` of that month is ISO weekday `n`. */
const weekdayName = (day: number): string =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'long' }).format(new Date(Date.UTC(2024, 0, day)));

const WEEKDAYS = ['1', '2', '3', '4', '5', '6', '7'] as const;

export interface QuestionnairePanelProps {
  data: CoachingQuestionnaire;
  accountId: AccountId;
  relationshipId: Uuid;
}

type Editor = {
  text: string;
  weekday: (typeof WEEKDAYS)[number];
  base: number | null;
  opId: OperationId;
  sending: boolean;
  message: string | null;
};

export function QuestionnairePanel({ data, accountId, relationshipId }: QuestionnairePanelProps): ReactElement {
  const read = useCallback(() => data.getQuestionnaire(relationshipId), [data, relationshipId]);
  const [loaded, reload] = useLoad(read);
  const [saved, setSaved] = useState<Questionnaire | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const fromRead = loaded.status === 'ready' ? loaded.value : null;
  const current = saved && (!fromRead || saved.revision >= fromRead.revision) ? saved : fromRead;

  const open = () =>
    setEditor({
      text: current?.questions.join('\n') ?? '',
      weekday: String(current?.weekday ?? 1) as Editor['weekday'],
      base: current?.revision ?? null,
      opId: newOperationId(),
      sending: false,
      message: null,
    });

  // Any change is a new payload, so a new operation id.
  const change = (patch: Partial<Editor>) =>
    setEditor((e) => (e ? { ...e, ...patch, opId: newOperationId(), message: null } : e));

  const save = () => {
    if (!editor || editor.sending) return;
    const questions = editor.text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '');
    if (questions.length === 0) {
      setEditor({ ...editor, message: t('coaching.questionnaire.empty') });
      return;
    }
    setEditor({ ...editor, sending: true, message: null });
    void data
      .define(
        { relationshipId, questions, weekday: Number(editor.weekday) as IsoWeekday, baseRevision: editor.base },
        { operationId: editor.opId, accountId },
      )
      .then((result) => {
        if (result.ok) {
          setSaved(result.value);
          setEditor(null);
          reload();
          return;
        }
        const e = result.error;
        if (e.kind === 'unconfirmed') {
          setEditor({ ...editor, sending: false, message: t('state.unconfirmed') });
        } else if (e.kind === 'stale_revision') {
          // The typed text stays; the next save is over the current revision.
          reload();
          setEditor({
            ...editor,
            base: e.currentRevision,
            opId: newOperationId(),
            sending: false,
            message: t('coaching.questionnaire.stale'),
          });
        } else {
          setEditor({ ...editor, opId: newOperationId(), sending: false, message: commandText(e) });
        }
      });
  };

  return (
    <section aria-labelledby="questionnaire-heading">
      <h2 id="questionnaire-heading">{t('coaching.questionnaire.heading')}</h2>
      {loaded.status === 'loading' && !current ? <LoadingState rows={1} /> : null}
      {loaded.status === 'error' && !current ? (
        <ReadError text={readFailureText(loaded.error)} onRetry={reload} />
      ) : null}
      {current ? (
        <>
          <p>{t('coaching.questionnaire.schedule', { day: weekdayName(current.weekday) })}</p>
          <ol>
            {current.questions.map((question, i) => (
              <li key={i} className="coaching__body">
                {question}
              </li>
            ))}
          </ol>
        </>
      ) : null}
      {current || loaded.status === 'ready' ? (
        <Button variant="secondary" onPress={open}>
          {t(current ? 'coaching.questionnaire.edit' : 'coaching.questionnaire.define')}
        </Button>
      ) : null}
      <p className="coaching__hint">{t('coaching.questionnaire.private')}</p>
      {editor ? (
        <Dialog
          title={t('coaching.questionnaire.heading')}
          open
          onClose={() => setEditor(null)}
          footer={
            <>
              <Button variant="primary" onPress={save} busy={editor.sending}>
                {t('action.save')}
              </Button>
              <Button variant="text" onPress={() => setEditor(null)}>
                {t('action.cancel')}
              </Button>
            </>
          }
        >
          <TextField
            label={t('coaching.questionnaire.questions')}
            hint={t('coaching.questionnaire.questionsHint')}
            value={editor.text}
            onChange={(text) => change({ text })}
            multiline
            autoFocus
            readOnly={editor.sending}
          />
          <ChoiceGroup
            legend={t('coaching.questionnaire.weekday')}
            appearance="radios"
            value={editor.weekday}
            options={WEEKDAYS.map((value) => ({ value, label: weekdayName(Number(value)) }))}
            onChange={(weekday) => change({ weekday })}
            disabled={editor.sending}
          />
          {editor.message ? (
            <p className="field__error" role="alert">
              {editor.message}
            </p>
          ) : null}
        </Dialog>
      ) : null}
    </section>
  );
}
