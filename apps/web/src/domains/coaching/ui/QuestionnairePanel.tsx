// The trainer's questionnaire of one pair on SCR-042 (Task 461, F-073): the questions, one per line, and the weekday.
// No answer is read here: the database gives the trainer none (no read rule is decided yet).
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { newOperationId } from '@reps/backend';
import {
  QUESTION_LENGTH_MAX,
  QUESTIONS_MAX,
  type CoachingQuestionnaire,
  type Questionnaire,
} from '@reps/domain-coaching';
import { LOCALE, t } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import type { IsoWeekday } from '@reps/shared/time';
import {
  afterDialogClosed,
  Button,
  ChoiceGroup,
  ConfirmDialog,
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
  /** Offline the panel stays mounted, so the typed questions are kept, and shows no client data (ADR-011). */
  online?: boolean;
}

type Editor = {
  text: string;
  weekday: (typeof WEEKDAYS)[number];
  base: number | null;
  opId: OperationId;
  sending: boolean;
  message: string | null;
  /** What the dialog opened with; anything else is unsaved input. */
  initial: { text: string; weekday: string };
};

export function QuestionnairePanel(props: QuestionnairePanelProps): ReactElement {
  const { data, accountId, relationshipId, online = true } = props;
  // Offline nothing is read; coming back online is a new read.
  const read = useCallback(
    async () => (online ? data.getQuestionnaire(relationshipId) : err({ kind: 'offline' as const })),
    [data, relationshipId, online],
  );
  const [loaded, reload] = useLoad(read);
  const [saved, setSaved] = useState<Questionnaire | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const fromRead = loaded.status === 'ready' ? loaded.value : null;
  const current = saved && (!fromRead || saved.revision >= fromRead.revision) ? saved : fromRead;

  const [discard, setDiscard] = useState(false);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const dirty = editor !== null && (editor.text !== editor.initial.text || editor.weekday !== editor.initial.weekday);
  const close = () => (dirty ? setDiscard(true) : setEditor(null));

  const open = () => {
    const initial = {
      text: current?.questions.join('\n') ?? '',
      weekday: String(current?.weekday ?? 1) as Editor['weekday'],
    };
    setEditor({
      ...initial,
      initial,
      base: current?.revision ?? null,
      opId: newOperationId(),
      sending: false,
      message: null,
    });
  };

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
    if (questions.length > QUESTIONS_MAX) {
      setEditor({ ...editor, message: t('coaching.questionnaire.tooMany') });
      return;
    }
    if (questions.some((question) => [...question].length > QUESTION_LENGTH_MAX)) {
      setEditor({ ...editor, message: t('coaching.questionnaire.questionTooLong') });
      return;
    }
    setEditor({ ...editor, sending: true, message: null });
    // An answer that arrives after the dialog closed, or after another one opened, leaves the editor as it is.
    const settle = (next: Editor | null) => setEditor((e) => (e?.opId === editor.opId ? next : e));
    void data
      .define(
        { relationshipId, questions, weekday: Number(editor.weekday) as IsoWeekday, baseRevision: editor.base },
        { operationId: editor.opId, accountId },
      )
      .then((result) => {
        if (result.ok) {
          setSaved(result.value);
          settle(null);
          reload();
          return;
        }
        const e = result.error;
        if (e.kind === 'unconfirmed') {
          settle({ ...editor, sending: false, message: t('state.unconfirmed') });
        } else if (e.kind === 'stale_revision') {
          // The typed text stays; the next save is over the current revision.
          reload();
          settle({
            ...editor,
            base: e.currentRevision,
            opId: newOperationId(),
            sending: false,
            message: t('coaching.questionnaire.stale'),
          });
        } else {
          settle({ ...editor, opId: newOperationId(), sending: false, message: commandText(e) });
        }
      });
  };

  return (
    <section aria-labelledby="questionnaire-heading">
      <h2 id="questionnaire-heading">{t('coaching.questionnaire.heading')}</h2>
      {!online ? (
        <p>{t('client.offline')}</p>
      ) : (
        <>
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
        </>
      )}
      <p className="coaching__hint">{t('coaching.questionnaire.private')}</p>
      <ConfirmDialog
        open={discard}
        title={t('form.discardText')}
        confirmLabel={t('note.discardAction')}
        cancelLabel={t('note.keepEditing')}
        tone="danger"
        onConfirm={() => {
          setDiscard(false);
          afterDialogClosed(() => setEditor(null));
        }}
        onCancel={() => setDiscard(false)}
      />
      {editor ? (
        <Dialog
          title={t('coaching.questionnaire.heading')}
          open
          onClose={() => setEditor(null)}
          initialFocus={field}
          dirty={dirty}
          onDiscardRequest={() => setDiscard(true)}
          footer={
            <>
              <Button variant="primary" onPress={save} busy={editor.sending}>
                {t('action.save')}
              </Button>
              <Button variant="text" onPress={close}>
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
            inputRef={field}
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
