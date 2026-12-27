// Audit P1-26: a note being typed by the trainer stays when a refetch fails and when the connection drops and returns.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import { t } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import { SessionCoachingPanel } from '../../../apps/web/src/domains/coaching/ui/SessionCoachingPanel.tsx';
import { ToastProvider } from '../../../apps/web/src/ui-kit/index.ts';
import { fakeCoaching, type FakeCoaching } from '../../find-it/fakes/coaching.ts';

const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId;
const SESSION = '7e000000-0000-4000-8000-0000000000bb' as Uuid;

beforeEach(() => clearPendingStore());

const panel = (data: FakeCoaching, offline: boolean) => (
  <ToastProvider routeKey="x">
    <SessionCoachingPanel
      mode="trainer"
      data={data}
      accountId={ME}
      sessionId={SESSION}
      features={{ notes: true, comments: false }}
      sessionRevision={1}
      clientAuthor="Ana (ana@exemplu.ro)"
      onDenied={() => undefined}
      offline={offline}
    />
  </ToastProvider>
);
const box = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: t('note.label') });

describe('the unsent trainer note', () => {
  test('stays through a failed refetch', async () => {
    const data = fakeCoaching({ me: ME, role: 'trainer' });
    const user = userEvent.setup();
    render(panel(data, false));
    await user.type(box(), 'Coatele aproape');
    let failed = 0;
    data.listSessionNotes = async () => {
      failed += 1;
      return err({ kind: 'offline' });
    };
    // The window focus runs the refetch, which now fails.
    await act(async () => void window.dispatchEvent(new Event('focus')));
    expect(failed).toBe(1);
    expect(box().value).toBe('Coatele aproape');
  });

  test('stays offline and back online', async () => {
    const data = fakeCoaching({ me: ME, role: 'trainer' });
    const user = userEvent.setup();
    const view = render(panel(data, false));
    await user.type(box(), 'Coatele aproape');
    view.rerender(panel(data, true));
    expect(box().value).toBe('Coatele aproape');
    view.rerender(panel(data, false));
    expect(box().value).toBe('Coatele aproape');
  });
});
