// Editing another comment while text is typed asks first; the typed text is dropped only on a yes.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import { t } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { SessionCoachingPanel } from '../../../apps/web/src/domains/coaching/ui/SessionCoachingPanel.tsx';
import { ToastProvider } from '../../../apps/web/src/ui-kit/index.ts';
import { fakeCoaching } from '../../find-it/fakes/coaching.ts';

const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId;
const SESSION = '7e000000-0000-4000-8000-0000000000bb' as Uuid;

beforeEach(() => clearPendingStore());

describe('the client comment composer', () => {
  test('pressing edit on a saved comment does not drop typed text without asking', async () => {
    const data = fakeCoaching({ me: ME, role: 'client' });
    const user = userEvent.setup();
    render(
      <ToastProvider routeKey="x">
        <SessionCoachingPanel
          mode="client"
          data={data}
          accountId={ME}
          sessionId={SESSION}
          features={{ notes: false, comments: true }}
          hasConnection={false}
          audience={[]}
        />
      </ToastProvider>,
    );
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    await user.type(screen.getByRole('textbox', { name: t('comment.label') }), 'Primul');
    await user.click(screen.getByRole('button', { name: t('comment.save') }));
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    await user.type(screen.getByRole('textbox', { name: t('comment.label') }), 'Netrimis');
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t('action.edit')}`) }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect((screen.getByRole('textbox', { name: t('comment.label') }) as HTMLTextAreaElement).value).toBe('Netrimis');
  });
});
