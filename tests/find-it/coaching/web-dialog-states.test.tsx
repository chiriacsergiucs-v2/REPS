// The trainer's preparation-note and questionnaire dialogs and the client's due-questionnaire prompt: where focus goes,
// what unsaved input asks before it is dropped, a late refusal, offline, and a failed read. Adapters faked.
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import { t } from '@reps/i18n';
import type { CoachingQuestionnaire, Questionnaire } from '@reps/domain-coaching';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { QuestionnairePrompt } from '../../../apps/web/src/app/QuestionnairePrompt.tsx';
import { ServicesProvider, type AppData } from '../../../apps/web/src/app/services.tsx';
import { QuestionnairePanel } from '../../../apps/web/src/domains/coaching/ui/QuestionnairePanel.tsx';
import { ToastProvider } from '../../../apps/web/src/ui-kit/index.ts';
import { fakeConsent } from '../fakes/consent.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { axeViolations, CLIENT } from '../setup.tsx';
import { clientRoute, renderTrainer, resetCoaching, trainerWorld } from './coaching-render.tsx';
import '../modules/coaching.ts';

const REL = 'aa000000-0000-4000-8000-000000000001' as Uuid;
const NOW = '2026-12-08T10:00:00.000Z' as Instant;
const QUESTIONNAIRE: Questionnaire = {
  relationshipId: REL,
  questions: ['Cum ai dormit?'],
  weekday: 1,
  updatedAt: NOW,
  revision: 1,
};
const q = (key: string) => t(`coaching.questionnaire.${key}` as 'action.cancel');

beforeEach(() => clearPendingStore());
afterEach(resetCoaching);

/** A command that answers when the test says so. */
function held<T>() {
  let answer!: (value: T) => void;
  const promise = new Promise<T>((resolve) => (answer = resolve));
  return { promise, answer };
}

const press = async (user: ReturnType<typeof userEvent.setup>, within_: HTMLElement, name: string) =>
  user.click(within(within_).getByRole('button', { name }));
const discardPrompt = () => screen.findByRole('alertdialog', { name: t('form.discardText') });

describe('SCR-043 preparation note', () => {
  const openPrep = async () => {
    const world = trainerWorld();
    const app = renderTrainer(world, { route: clientRoute(world) });
    await app.user.click(await screen.findByRole('button', { name: t('prep.pin') }));
    const dialog = await screen.findByRole('dialog', { name: t('prep.heading') });
    return { world, dialog, ...app };
  };
  const heading = () => screen.getByRole('heading', { name: t('prep.heading'), level: 2 });

  test('the dialog opens on its text field; pinning and deleting leave focus on the section heading', async () => {
    const { user, dialog } = await openPrep();
    const field = within(dialog).getByLabelText(t('prep.text'));
    await waitFor(() => expect(document.activeElement).toBe(field));
    await user.type(field, 'Genunchi');
    await press(user, dialog, t('action.save'));
    await waitFor(() => expect(document.activeElement).toBe(heading()));
    await user.click(screen.getByRole('button', { name: t('prep.delete') }));
    const confirm = await screen.findByRole('alertdialog', { name: t('prep.deleteConfirm') });
    await press(user, confirm, t('prep.delete'));
    await screen.findByRole('button', { name: t('prep.pin') });
    await waitFor(() => expect(document.activeElement).toBe(heading()));
  });

  test('a save that fails after the dialog was closed does not open it again', async () => {
    const { world, user, dialog } = await openPrep();
    const save = held<Awaited<ReturnType<typeof world.coaching.savePreparationNote>>>();
    world.coaching.savePreparationNote = () => save.promise;
    await user.type(within(dialog).getByLabelText(t('prep.text')), 'Genunchi');
    await press(user, dialog, t('action.save'));
    await press(user, dialog, t('action.cancel'));
    await press(user, await discardPrompt(), t('note.discardAction'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: t('prep.heading') })).toBeNull());
    await act(async () => save.answer(err({ kind: 'unconfirmed' })));
    expect(screen.queryByRole('dialog', { name: t('prep.heading') })).toBeNull();
  });
});

function source() {
  const fake = {
    getQuestionnaire: vi.fn(async () => ok(QUESTIONNAIRE)),
    listMyQuestionnaires: vi.fn(async () => ok([QUESTIONNAIRE])),
    listAnswers: vi.fn(async () => ok([])),
    define: vi.fn(async () => ok(QUESTIONNAIRE)),
    answer: vi.fn(async () => ok({})),
    skip: vi.fn(async () => ok({})),
  };
  return fake as typeof fake & CoachingQuestionnaire;
}

describe('the trainer questionnaire dialog', () => {
  const panel = (data: CoachingQuestionnaire, online = true) => (
    <QuestionnairePanel data={data} accountId={CLIENT.id} relationshipId={REL} online={online} />
  );
  async function openEditor(data = source()) {
    const view = render(panel(data));
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: q('edit') }));
    const dialog = screen.getByRole('dialog');
    const field = () => screen.getByRole('textbox', { name: q('questions') }) as HTMLTextAreaElement;
    return { data, view, user, dialog, field };
  }

  test('opens on the questions; unsaved ones are asked about before they are dropped', async () => {
    const { user, dialog, field } = await openEditor();
    await waitFor(() => expect(document.activeElement).toBe(field()));
    await user.type(field(), ' Și azi?');
    await press(user, dialog, t('action.cancel'));
    const prompt = await discardPrompt();
    expect(await axeViolations()).toEqual([]);
    await press(user, prompt, t('note.keepEditing'));
    expect(field().value).toBe('Cum ai dormit? Și azi?');
    await press(user, dialog, t('action.cancel'));
    await press(user, await discardPrompt(), t('note.discardAction'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('an unchanged questionnaire closes without asking', async () => {
    const { user, dialog } = await openEditor();
    await press(user, dialog, t('action.cancel'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  test('a save that fails after the dialog was closed does not open it again', async () => {
    const data = source();
    const save = held<Awaited<ReturnType<typeof data.define>>>();
    data.define.mockImplementation(() => save.promise as never);
    const { user, dialog } = await openEditor(data);
    await press(user, dialog, t('action.save'));
    await press(user, dialog, t('action.cancel'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await act(async () => save.answer(err({ kind: 'unconfirmed' }) as never));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('going offline keeps the typed questions and shows none of the stored ones', async () => {
    const { data, view, user, field } = await openEditor();
    await user.type(field(), ' Și azi?');
    view.rerender(panel(data, false));
    expect(await screen.findByText(t('client.offline'))).toBeTruthy();
    expect(screen.queryByRole('listitem')).toBeNull();
    expect(field().value).toBe('Cum ai dormit? Și azi?');
  });
});

describe('the client’s due questionnaire', () => {
  function prompt(data: CoachingQuestionnaire) {
    render(
      <ServicesProvider
        value={{
          account: CLIENT,
          now: () => NOW,
          data: {
            questionnaire: data,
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

  test('a first read that fails offers a retry that brings the card', async () => {
    const data = source();
    data.listMyQuestionnaires.mockResolvedValueOnce(err({ kind: 'unavailable' }) as never);
    const user = prompt(data);
    await user.click(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('button', { name: q('open') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
  });

  test.each(['listMyQuestionnaires', 'listAnswers'] as const)(
    'a later failed %s keeps the card and the typed answer',
    async (read) => {
      const data = source();
      data.answer.mockResolvedValueOnce(err({ kind: 'stale_revision' }) as never);
      const user = prompt(data);
      await user.click(await screen.findByRole('button', { name: q('open') }));
      await user.type(screen.getByRole('textbox', { name: 'Cum ai dormit?' }), 'Bine');
      data[read].mockResolvedValue(err({ kind: 'unavailable' }) as never);
      await user.click(screen.getByRole('button', { name: q('send') }));
      await waitFor(() => expect(data.listMyQuestionnaires).toHaveBeenCalledTimes(2));
      await act(async () => undefined);
      expect((screen.getByRole('textbox', { name: 'Cum ai dormit?' }) as HTMLTextAreaElement).value).toBe('Bine');
      expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
    },
  );
});
