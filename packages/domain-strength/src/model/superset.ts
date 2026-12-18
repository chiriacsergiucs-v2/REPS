// Superset grouping in the workout draft (Task 236, PF-116; Question 62): sets done alternately share a `groupId`.
// Pure operations over the draft record. Grouping never changes a set's values, unit or position (the performed order is
// the order of the sets), and the resume prefill ignores the group (C-ST-11). The finish command carries the group once
// per set (`finishPayload`, C-ST-08).
import type { Uuid } from '@reps/shared/ids';
import type { DraftSet, WorkoutDraft } from './types.ts';

/** Puts the named sets of the draft into one group; a set id that is not in the draft is ignored. */
export function assignGroup(draft: WorkoutDraft, setIds: ReadonlyArray<Uuid>, groupId: Uuid): WorkoutDraft {
  const named = new Set(setIds);
  return { ...draft, sets: draft.sets.map((s) => (named.has(s.id) ? { ...s, groupId } : s)) };
}

/** Takes the named sets out of any group; the key is removed so the record reads as an older draft does. */
export function clearGroup(draft: WorkoutDraft, setIds: ReadonlyArray<Uuid>): WorkoutDraft {
  const named = new Set(setIds);
  return {
    ...draft,
    sets: draft.sets.map((s) => {
      if (!named.has(s.id) || s.groupId === undefined) return s;
      const next: DraftSet = { ...s };
      delete next.groupId;
      return next;
    }),
  };
}

export type SupersetGroup = { groupId: Uuid; sets: DraftSet[]; exerciseIds: Uuid[] };

/** The groups of the draft in order of their first set; the sets of a group keep their saved order. */
export function supersetGroups(draft: Pick<WorkoutDraft, 'sets'>): SupersetGroup[] {
  const groups = new Map<Uuid, SupersetGroup>();
  for (const s of draft.sets) {
    if (s.groupId === undefined) continue;
    const group = groups.get(s.groupId) ?? { groupId: s.groupId, sets: [], exerciseIds: [] };
    group.sets.push(s);
    if (!group.exerciseIds.includes(s.exerciseId)) group.exerciseIds.push(s.exerciseId);
    groups.set(s.groupId, group);
  }
  return [...groups.values()];
}
