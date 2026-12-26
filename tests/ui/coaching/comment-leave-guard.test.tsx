// Audit P5-23: typed comment text holds a reload and registers with the route guard; an empty or cancelled composer
// does neither.
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import { t } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { SessionCoachingPanel } from '../../../apps/web/src/domains/coaching/ui/SessionCoachingPanel.tsx';
import { LeaveGuardContext, ToastProvider, type LeaveGuard } from '../../../apps/web/src/ui-kit/index.ts';
import { fakeCoaching } from '../../find-it/fakes/coaching.ts';

const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId;
const SESSION = '7e000000-0000-4000-8000-0000000000bb' as Uuid;

beforeEach(() => clearPendingStore());

const reloadAsked = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));

describe('the client comment composer', () => {
  test('asks only while unsent text is typed', async () => {
    const guards = new Set<LeaveGuard>();
    const registry = {
      register: (guard: LeaveGuard) => {
        guards.add(guard);
        return () => void guards.delete(guard);
      },
    };
    const held = () => [...guards].some((g) => g.dirty());
    const user = userEvent.setup();
    render(
      <LeaveGuardContext.Provider value={registry}>
        <ToastProvider routeKey="x">
          <SessionCoachingPanel
            mode="client"
            data={fakeCoaching({ me: ME, role: 'client' })}
            accountId={ME}
            sessionId={SESSION}
            features={{ notes: false, comments: true }}
            hasConnection={false}
            audience={[]}
          />
        </ToastProvider>
      </LeaveGuardContext.Provider>,
    );
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    expect(reloadAsked()).toBe(false);
    expect(held()).toBe(false);
    await user.type(screen.getByRole('textbox', { name: t('comment.label') }), 'A mers bine');
    expect(reloadAsked()).toBe(true);
    expect(held()).toBe(true);
    await user.click(screen.getByRole('button', { name: t('action.cancel') }));
    expect(reloadAsked()).toBe(false);
    expect(held()).toBe(false);
  });
});
