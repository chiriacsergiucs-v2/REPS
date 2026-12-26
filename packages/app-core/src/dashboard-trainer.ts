// The reads and view values of the trainer-home widgets (F-098, SCR-069), once for the web and the Expo app (ADR-041). The
// database decides every read (ADR-009); the position check only picks the message.
import type { FoodGoal } from '@reps/domain-food';
import { formatDecimal, t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import type { PinnedCategory } from '@reps/shared/dashboard';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';

/** The connections where the person is the trainer; with a category, only those that share it. */
export const trainerClients = <
  C extends { myPosition: string; grants: Record<PinnedCategory, { state: string }> },
>(
  connections: readonly C[],
  category: PinnedCategory | null = null,
): C[] =>
  connections.filter(
    (c) => c.myPosition === 'trainer' && (category === null || c.grants[category].state === 'shared'),
  );

/** The connection a pinned widget names; one where the person is not the trainer reads as denied. */
export async function readPinnedClient<C extends { myPosition: string }, E>(
  data: { getConnection(input: { relationshipId: Uuid }): Promise<Result<C, E>> },
  relationshipId: string,
): Promise<Result<C, E | { kind: 'denied' }>> {
  const found = await data.getConnection({ relationshipId: relationshipId as Uuid });
  if (!found.ok) return err(found.error);
  return found.value.myPosition === 'trainer' ? ok(found.value) : err({ kind: 'denied' });
}

export const newestSession = <S extends { sessionDate: CivilDate }>(sessions: readonly S[]): S | undefined =>
  [...sessions].sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))[0];

/** F-093: the energy line of the client's newest goal that has started; null when there is none. */
export function currentGoalText(goals: readonly FoodGoal[], today: CivilDate): string | null {
  const current = goals
    .filter((g) => g.effectiveFrom <= today)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
  return current
    ? tWidgets('trainerWidgets.goal.energy', {
        value: formatDecimal(current.energy.value),
        unit: t(`food.unit.${current.energy.unit}`),
      })
    : null;
}
