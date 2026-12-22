// Test catch-up for Task 795 (ledger S14), the "web failure paths" row of planning/test-gaps.md: the download URL is
// revoked later, a file the browser cannot read ends loading with a message, a refused delete or undo says why, a cue
// that could not be read offers a retry, and a failed refetch keeps what is shown. Components are rendered directly
// with in-memory fakes; no request leaves.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { ReactElement } from 'react';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { PreparationNotePanel } from '../../apps/web/src/domains/coaching/ui/PreparationNotePanel.tsx';
import { SessionCoachingPanel } from '../../apps/web/src/domains/coaching/ui/SessionCoachingPanel.tsx';
import { ExportScreen } from '../../apps/web/src/domains/transfer/ui/ExportScreen.tsx';
import { FileScreen } from '../../apps/web/src/domains/transfer/ui/FileScreen.tsx';
import type { TransferContext } from '../../apps/web/src/domains/transfer/ui/shared.tsx';
import { resetWizard } from '../../apps/web/src/domains/transfer/index.ts';
import { ToastProvider, ToastRegion } from '../../apps/web/src/ui-kit/index.ts';
import { fakeCoaching, type FakeCoaching } from '../find-it/fakes/coaching.ts';
import { fakeStrength } from '../find-it/fakes/strength.ts';
import { fakeTransfer } from '../find-it/fakes/transfer.ts';

const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId;
const PAIR = '7e000000-0000-4000-8000-0000000000aa' as Uuid;
const SESSION = '7e000000-0000-4000-8000-0000000000bb' as Uuid;
const NOW = '2026-12-08T10:00:00.000Z' as Instant;

const offline = async () => err({ kind: 'offline' as const });

const mount = (element: ReactElement) =>
  render(
    <ToastProvider routeKey="x">
      {element}
      <ToastRegion />
    </ToastProvider>,
  );

const transferContext = (data: TransferContext['data']): TransferContext => ({
  data,
  accountId: ME,
  online: true,
  zone: 'Europe/Bucharest' as IanaZone,
  now: () => NOW,
  nav: { href: (p: string) => p, go: () => undefined } as unknown as TransferContext['nav'],
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetWizard();
});

describe('Task 795 transfer', () => {
  test('the export download URL is still alive after the click and revoked ten seconds later', async () => {
    const data = fakeTransfer(fakeStrength());
    data.listSessions = async () => ({ ok: true, value: [{}] as never });
    data.exportWorkouts = async () => ({
      ok: true,
      value: [{ sessionId: 's', workoutDate: '2026-12-08', exercise: 'Genuflexiune' }] as never,
    });
    URL.createObjectURL = vi.fn(() => 'blob:export');
    URL.revokeObjectURL = vi.fn();
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mount(<ExportScreen ctx={transferContext(data)} />);
    fireEvent.click(await screen.findByRole('button', { name: t('export.download') }));
    await waitFor(() => expect(clicked).toHaveBeenCalledTimes(1));
    await act(() => vi.advanceTimersByTimeAsync(9_000));
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:export');
  });

  test('a file the browser cannot read ends loading and shows the unreadable message', async () => {
    const user = userEvent.setup();
    const file = new File(['a;b'], 'antrenamente.csv', { type: 'text/csv' });
    file.arrayBuffer = () => Promise.reject(new DOMException('gone', 'NotReadableError'));
    mount(<FileScreen ctx={transferContext(fakeTransfer(fakeStrength()))} />);
    await user.upload(screen.getByLabelText(t('import.chooseFile')), file);
    expect((await screen.findByRole('alert')).textContent).toBe(t('import.unreadable'));
    expect(screen.queryByText(t('state.loading'))).toBeNull();
  });
});

const prepared = (): FakeCoaching =>
  fakeCoaching({
    me: ME,
    role: 'trainer',
    prep: [{ relationshipId: PAIR, body: 'Verifică genunchiul', updatedAt: NOW, revision: 1, hidden: false }],
  });

const prepPanel = (data: FakeCoaching) => <PreparationNotePanel data={data} accountId={ME} relationshipId={PAIR} />;

describe('Task 795 preparation note', () => {
  test('a cue that could not be read offers a retry and no pin, then shows the cue', async () => {
    const user = userEvent.setup();
    const data = prepared();
    const read = data.getPreparationNote.bind(data);
    data.getPreparationNote = offline;
    mount(prepPanel(data));
    const retry = await screen.findByRole('button', { name: t('action.retry') });
    expect(screen.getByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('prep.pin') })).toBeNull();
    data.getPreparationNote = read;
    await user.click(retry);
    expect(await screen.findByText('Verifică genunchiul')).toBeTruthy();
  });

  test('a failed refetch on focus keeps the cue already shown', async () => {
    const data = prepared();
    mount(prepPanel(data));
    await screen.findByText('Verifică genunchiul');
    const refetch = vi.fn(offline);
    data.getPreparationNote = refetch;
    await act(async () => {
      fireEvent.focus(window);
    });
    expect(refetch).toHaveBeenCalled();
    expect(screen.getByText('Verifică genunchiul')).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
  });

  const remove = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: t('prep.delete') }));
    const buttons = screen.getAllByRole('button', { name: t('prep.delete'), hidden: true });
    await user.click(buttons.at(-1) as HTMLElement);
  };

  test('a refused delete says why and keeps the cue', async () => {
    const user = userEvent.setup();
    const data = prepared();
    data.setPreparationNoteHidden = offline;
    mount(prepPanel(data));
    await remove(user);
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.offlineWrite'));
    expect(screen.getByText('Verifică genunchiul')).toBeTruthy();
  });

  test('a refused undo of the delete says why', async () => {
    const user = userEvent.setup();
    const data = prepared();
    const hide = data.setPreparationNoteHidden.bind(data);
    data.setPreparationNoteHidden = async (input, opts) => (input.hidden ? hide(input, opts) : offline());
    mount(prepPanel(data));
    await remove(user);
    await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.offlineWrite'));
  });
});

const commented = (): FakeCoaching =>
  fakeCoaching({
    me: ME,
    role: 'client',
    comments: [
      {
        id: '7ec00000-0000-4000-8000-000000000001' as Uuid,
        sessionId: SESSION,
        clientId: ME,
        body: 'A mers greu',
        createdAt: NOW,
        editedAt: null,
        deletedAt: null,
        revision: 1,
      },
    ],
  });

const commentsPanel = (data: FakeCoaching) => (
  <SessionCoachingPanel
    mode="client"
    data={data}
    accountId={ME}
    sessionId={SESSION}
    features={{ notes: false, comments: true }}
    hasConnection={false}
    audience={[]}
  />
);

describe('Task 795 session comments', () => {
  test('a refused delete says why and keeps the comment', async () => {
    const user = userEvent.setup();
    const data = commented();
    data.setSessionCommentDeleted = offline;
    mount(commentsPanel(data));
    await user.click(await screen.findByRole('button', { name: t('action.delete') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.offlineWrite'));
    expect(screen.getByText('A mers greu')).toBeTruthy();
  });

  test('a refused undo of the delete says why', async () => {
    const user = userEvent.setup();
    const data = commented();
    const set = data.setSessionCommentDeleted.bind(data);
    data.setSessionCommentDeleted = async (input, opts) => (input.deleted ? set(input, opts) : offline());
    mount(commentsPanel(data));
    await user.click(await screen.findByRole('button', { name: t('action.delete') }));
    await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.offlineWrite'));
  });
});
