// Task 879: the trainer-note reads of the strength context (C-CH-13 unread notes, Task 880 note counts).
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { err, ok } from '@reps/shared/result';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { useStrengthContext } from '../../../apps/web/src/app/context-strength.ts';
import { RouterProvider } from '../../../apps/web/src/app/router.tsx';
import { defaultServices, ServicesProvider, type AppData } from '../../../apps/web/src/app/services.tsx';

const id = (n: number) => `s${n}` as Uuid;

function context(coaching: Partial<AppData['coaching']>) {
  const data = { ...defaultServices.data, coaching: { ...defaultServices.data.coaching, ...coaching } };
  const account = { id: 'a' as AccountId, email: 'ana@example.test' };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RouterProvider>
      <ServicesProvider value={{ ...defaultServices, account, data }}>{children}</ServicesProvider>
    </RouterProvider>
  );
  const { result } = renderHook(() => useStrengthContext(), { wrapper });
  if (!result.current) throw new Error('signed in: a context is expected');
  return result.current;
}

describe('strength context coaching reads', () => {
  test('unreadNotes maps the counts by session; a failed read shows none', async () => {
    const list = vi.fn().mockResolvedValueOnce(ok([{ sessionId: id(1), unreadCount: 2 }]));
    list.mockResolvedValue(err({ kind: 'offline' }));
    const ctx = context({ listUnreadNotes: list });
    expect(await ctx.unreadNotes?.()).toEqual(new Map([[id(1), 2]]));
    expect(await ctx.unreadNotes?.()).toEqual(new Map());
  });

  test('sessionNoteCounts counts every session, six reads at a time, and ends at the first failed batch', async () => {
    const sessions = Array.from({ length: 8 }, (_, i) => id(i));
    const read = vi.fn(async () => ok([{}, {}]));
    const ctx = context({ listSessionNotes: read as never });
    expect(await ctx.sessionNoteCounts?.(sessions)).toEqual(new Map(sessions.map((s) => [s, 2])));
    expect(read).toHaveBeenCalledTimes(8);
    const failing = vi.fn(async () => err({ kind: 'offline' }));
    const other = context({ listSessionNotes: failing as never });
    expect(await other.sessionNoteCounts?.(sessions)).toBeNull();
    expect(failing).toHaveBeenCalledTimes(6);
  });
});
