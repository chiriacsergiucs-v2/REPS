// Task 461 (questionnaire screens): the trainer defines and edits the schedule, the client sees a due prompt and answers
// or skips; a stale answer keeps the typed text and an unanswered command is resent under its id. The two parts are
// rendered directly with a fake adapter. Clock: Tuesday 8 December 2026.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import { t } from '@reps/i18n';
import type { CoachingQuestionnaire, Questionnaire, QuestionnaireAnswer } from '@reps/domain-coaching';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { err, ok } from '@reps/shared/result';
import { QuestionnairePrompt } from '../../../apps/web/src/app/QuestionnairePrompt.tsx';
import { ServicesProvider, type AppData } from '../../../apps/web/src/app/services.tsx';
import { QuestionnairePanel } from '../../../apps/web/src/domains/coaching/ui/QuestionnairePanel.tsx';
import { ToastProvider } from '../../../apps/web/src/ui-kit/index.ts';
import { fakeConsent } from '../fakes/consent.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { axeViolations, CLIENT } from '../setup.tsx';
import '../modules/coaching.ts';

const REL = 'aa000000-0000-4000-8000-000000000001' as Uuid;
const NOW = '2026-12-08T10:00:00.000Z' as Instant;
const questionnaire = (over: Partial<Questionnaire> = {}): Questionnaire => ({
  relationshipId: REL,
  questions: ['Cum ai dormit?', 'Te doare ceva?'],
  weekday: 1,
  updatedAt: NOW,
  revision: 1,
  ...over,
});

function fake(current: Questionnaire | null = questionnaire(), answers: QuestionnaireAnswer[] = []) {
  const source = {
    getQuestionnaire: vi.fn(async () => ok(current)),
    listMyQuestionnaires: vi.fn(async () => ok(current ? [current] : [])),
    listAnswers: vi.fn(async () => ok(answers)),
    define: vi.fn(async (input: { questions: string[] }) => ok(questionnaire({ questions: input.questions }))),
    answer: vi.fn(async () => ok({})),
    skip: vi.fn(async () => ok({})),
  };
  return source as typeof source & CoachingQuestionnaire;
}

beforeEach(() => clearPendingStore());

function prompt(source: CoachingQuestionnaire) {
  render(
    <ServicesProvider
      value={{
        account: CLIENT,
        now: () => NOW,
        data: {
          questionnaire: source,
          consent: fakeConsent({ me: CLIENT.id }),
          identity: fakeIdentity(),
          zone: 'Europe/Bucharest',
          resendPending: async () => undefined,
        } as unknown as AppData,
      }}
    >
      <ToastProvider routeKey="test">
        <QuestionnairePrompt />
      </ToastProvider>
    </ServicesProvider>,
  );
  return userEvent.setup();
}

const name = (key: string) => t(`coaching.questionnaire.${key}` as 'action.cancel');
const openButton = () => screen.findByRole('button', { name: name('open') });
const box = (question: string) => screen.getByRole('textbox', { name: question }) as HTMLTextAreaElement;
const send = () => screen.getByRole('button', { name: name('send') });
const sent = (source: ReturnType<typeof fake>, n: number) =>
  source.answer.mock.calls[n] as unknown as [
    { dueDate: string; answers: string[]; baseRevision: number },
    { operationId: string },
  ];

describe('Task 461 the client prompt', () => {
  test('a due questionnaire is offered, and answered with a blank left blank', async () => {
    const source = fake();
    const user = prompt(source);
    await user.click(await openButton());
    await user.type(box('Cum ai dormit?'), 'Bine');
    expect(await axeViolations()).toEqual([]);
    await user.click(send());
    await waitFor(() => expect(screen.queryByRole('button', { name: name('open') })).toBeNull());
    expect(sent(source, 0)[0]).toMatchObject({ dueDate: '2026-12-07', answers: ['Bine', ''], baseRevision: 1 });
  });

  test('all blank is not sent', async () => {
    const source = fake();
    const user = prompt(source);
    await user.click(await openButton());
    await user.click(send());
    expect((await screen.findByRole('alert')).textContent).toBe(name('blankAll'));
    expect(source.answer).not.toHaveBeenCalled();
  });

  test('skipping removes the prompt', async () => {
    const source = fake();
    const user = prompt(source);
    await user.click(await screen.findByRole('button', { name: name('skip') }));
    await waitFor(() => expect(screen.queryByRole('button', { name: name('open') })).toBeNull());
    expect(source.skip.mock.calls[0]).toMatchObject([{ relationshipId: REL, dueDate: '2026-12-07' }, {}]);
  });

  test.each(['answered', 'skipped'])('a date already %s is not offered again', async (status) => {
    const source = fake(questionnaire(), [
      {
        relationshipId: REL,
        dueDate: '2026-12-07' as never,
        questions: [],
        answers: null,
        answeredAt: status === 'answered' ? NOW : null,
        skippedAt: status === 'skipped' ? NOW : null,
      },
    ]);
    prompt(source);
    await waitFor(() => expect(source.listAnswers).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: name('open') })).toBeNull();
  });

  test('a send without an answer is retried under the same id; changed text gets a new one', async () => {
    const source = fake();
    source.answer.mockResolvedValue(err({ kind: 'unconfirmed' }) as never);
    const user = prompt(source);
    await user.click(await openButton());
    await user.type(box('Cum ai dormit?'), 'Bine');
    await user.click(send());
    await screen.findByRole('alert');
    await user.click(send());
    await waitFor(() => expect(source.answer).toHaveBeenCalledTimes(2));
    expect(sent(source, 1)[1].operationId).toBe(sent(source, 0)[1].operationId);
    await user.type(box('Cum ai dormit?'), '!');
    await user.click(send());
    await waitFor(() => expect(source.answer).toHaveBeenCalledTimes(3));
    expect(sent(source, 2)[1].operationId).not.toBe(sent(source, 0)[1].operationId);
  });

  test('a changed questionnaire keeps the typed text and is sent again over the new revision', async () => {
    const source = fake();
    source.answer.mockImplementationOnce(async () => {
      source.listMyQuestionnaires.mockImplementation(async () => ok([questionnaire({ revision: 2 })]));
      return err({ kind: 'stale_revision' }) as never;
    });
    const user = prompt(source);
    await user.click(await openButton());
    await user.type(box('Cum ai dormit?'), 'Bine');
    await user.click(send());
    expect((await screen.findByRole('alert')).textContent).toBe(name('stale'));
    await waitFor(() => expect(source.listMyQuestionnaires).toHaveBeenCalledTimes(2));
    expect(box('Cum ai dormit?').value).toBe('Bine');
    await user.click(send());
    await waitFor(() => expect(source.answer).toHaveBeenCalledTimes(2));
    expect(sent(source, 1)[0]).toMatchObject({ answers: ['Bine', ''], baseRevision: 2 });
    expect(sent(source, 1)[1].operationId).not.toBe(sent(source, 0)[1].operationId);
  });

  // BUG: apps/web/src/app/QuestionnairePrompt.tsx keys each card by relationship and due date. When the trainer's change
  // moves the weekday, the reload after the stale answer gives another due date, so the card is mounted anew: the
  // dialog closes and the typed answers are lost.
  test('a changed weekday also keeps the typed text', async () => {
    const source = fake();
    source.answer.mockImplementationOnce(async () => {
      source.listMyQuestionnaires.mockImplementation(async () => ok([questionnaire({ revision: 2, weekday: 2 })]));
      return err({ kind: 'stale_revision' }) as never;
    });
    const user = prompt(source);
    await user.click(await openButton());
    await user.type(box('Cum ai dormit?'), 'Bine');
    await user.click(send());
    await waitFor(() => expect(source.listAnswers).toHaveBeenCalledTimes(2));
    await new Promise((done) => setTimeout(done, 20));
    expect(screen.queryByRole('textbox', { name: 'Cum ai dormit?' })).not.toBeNull();
    expect(box('Cum ai dormit?').value).toBe('Bine');
  });
});

describe('Task 461 the trainer panel', () => {
  function panel(source: CoachingQuestionnaire) {
    render(<QuestionnairePanel data={source} accountId={CLIENT.id} relationshipId={REL} />);
    return userEvent.setup();
  }
  const save = () => screen.getByRole('button', { name: t('action.save') });
  const questions = () => screen.getByRole('textbox', { name: name('questions') }) as HTMLTextAreaElement;
  const defined = (source: ReturnType<typeof fake>, n: number) =>
    source.define.mock.calls[n] as unknown as [
      { questions: string[]; weekday: number; baseRevision: number | null },
      { operationId: string },
    ];

  test('defines questions, one per line, on a chosen weekday', async () => {
    const source = fake(null);
    const user = panel(source);
    await user.click(await screen.findByRole('button', { name: name('define') }));
    await user.click(save());
    expect((await screen.findByRole('alert')).textContent).toBe(name('empty'));
    await user.type(questions(), 'Unu{Enter}{Enter}  Doi ');
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'vineri' }));
    await user.click(save());
    await waitFor(() => expect(source.define).toHaveBeenCalledTimes(1));
    expect(defined(source, 0)[0]).toMatchObject({ questions: ['Unu', 'Doi'], weekday: 5, baseRevision: null });
  });

  test('edits over the revision seen; a stale save keeps the typed text and then saves over the current one', async () => {
    const source = fake(questionnaire({ revision: 3 }));
    source.define.mockResolvedValueOnce(err({ kind: 'stale_revision', currentRevision: 4 }) as never);
    const user = panel(source);
    await user.click(await screen.findByRole('button', { name: name('edit') }));
    await user.clear(questions());
    await user.type(questions(), 'Nou');
    await user.click(save());
    expect((await screen.findByRole('alert')).textContent).toBe(name('stale'));
    expect(questions().value).toBe('Nou');
    await user.click(save());
    await waitFor(() => expect(source.define).toHaveBeenCalledTimes(2));
    expect(defined(source, 0)[0].baseRevision).toBe(3);
    expect(defined(source, 1)[0]).toMatchObject({ baseRevision: 4, questions: ['Nou'] });
    expect(defined(source, 1)[1].operationId).not.toBe(defined(source, 0)[1].operationId);
  });

  test('a save without an answer is retried under the same id', async () => {
    const source = fake(questionnaire());
    source.define.mockResolvedValue(err({ kind: 'unconfirmed' }) as never);
    const user = panel(source);
    await user.click(await screen.findByRole('button', { name: name('edit') }));
    await user.click(save());
    await screen.findByRole('alert');
    await user.click(save());
    await waitFor(() => expect(source.define).toHaveBeenCalledTimes(2));
    expect(defined(source, 1)[1].operationId).toBe(defined(source, 0)[1].operationId);
  });
});
