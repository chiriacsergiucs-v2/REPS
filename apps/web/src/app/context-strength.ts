// The strength context every strength screen and the journal's workout card (SCR-010) get (FLOW 12). Kept apart from
// screens-strength.tsx so the journal, in the start chunk, does not load the strength route chunk (G-092).
import { useMemo } from 'react';
import type { StrengthContext } from '../domains/strength/index.ts';
import { deviceZone, type CivilMonth } from '@reps/shared/time';
import { href, useRouter } from './router.tsx';
import { useOnlineStatus, useServices } from './services.tsx';

/** The device's zone (D-334); tests fix it through `AppData.zone`. */

/** The workouts path; empty in a build without F-018 (T-201). */
export const STRENGTH_BASE = __FEATURE_F_018__ ? '/antrenamente' : '';

/** The context every strength screen and the journal's workout card (SCR-010) get; null while signed out. */
export function useStrengthContext(): StrengthContext | null {
  const { account, now, data, sessionEnded } = useServices();
  const { navigate } = useRouter();
  const online = useOnlineStatus();
  return useMemo(() => {
    if (!account) return null;
    return {
      data: data.strength,
      accountId: account.id,
      now,
      zone: data.zone ?? deviceZone(),
      online,
      nav: {
        workouts: STRENGTH_BASE,
        active: `${STRENGTH_BASE}/activ`,
        session: (id) => `${STRENGTH_BASE}/sesiune/${id}`,
        exerciseHistory: __FEATURE_F_055__ ? (id) => `${STRENGTH_BASE}/exercitiu/${id}` : null,
        reassign: __FEATURE_F_054__ ? (id) => `${STRENGTH_BASE}/exercitiu/${id}/muta-seturi` : null,
        calendar: __FEATURE_F_045__
          ? (month?: CivilMonth) => `${STRENGTH_BASE}/calendar${month ? `/${month}` : ''}`
          : null,
        exportPath: __FEATURE_F_060__ ? '/cont/export' : null,
        importPath: __FEATURE_F_023__ ? '/cont/import' : null,
        href,
        go: navigate,
      },
      // C-CH-13 (D-463): the client's unread trainer notes by session; a failed read shows no indicator.
      unreadNotes: __FEATURE_F_022__
        ? async () => {
            const found = await data.coaching.listUnreadNotes();
            return new Map(found.ok ? found.value.map((u) => [u.sessionId, u.unreadCount] as const) : []);
          }
        : undefined,
      sessionNoteCounts:
        __FEATURE_F_054__ && __FEATURE_F_022__
          ? async (sessionIds) => {
              const counts = new Map<string, number>();
              // Task 880: a few reads at a time; the first failed read ends it.
              for (let i = 0; i < sessionIds.length; i += 6) {
                const batch = sessionIds.slice(i, i + 6);
                const read = await Promise.all(
                  batch.map(async (sessionId) => ({
                    sessionId,
                    found: await data.coaching.listSessionNotes({ sessionId }),
                  })),
                );
                for (const { sessionId, found } of read) {
                  if (!found.ok) return null;
                  counts.set(sessionId, found.value.length);
                }
              }
              return counts;
            }
          : undefined,
      features: {
        plates: __FEATURE_F_051__,
        restTimer: __FEATURE_F_048__,
        reminder: __FEATURE_F_056__,
        rename: __FEATURE_F_007__,
      },
      sessionEnded,
    };
  }, [account, now, data, online, navigate, sessionEnded]);
}
