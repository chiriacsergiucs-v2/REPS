// Superset grouping in the workout draft (Task 236, PF-116; Question 62): sets done alternately share a `groupId`.
// Pure operations over the draft record. Grouping never changes a set's values, unit or position (the performed order is
// the order of the sets), and the resume prefill ignores the group (C-ST-11). The finish command carries the group once
// per set (`finishPayload`, C-ST-08).
import type { Uuid } from '@reps/shared/ids';
import type { DraftSet, PerformedSet, WorkoutDraft } from './types.ts';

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

/** What the session view shows: an exercise's own sets, or the sets of one superset group together (Task 237, C-ST-40). */
export type SessionBlock =
  | { kind: 'exercise'; exerciseId: Uuid; exerciseName: string; sets: PerformedSet[] }
  | { kind: 'superset'; groupId: Uuid; exercises: { exerciseId: Uuid; exerciseName: string }[]; sets: PerformedSet[] };

/**
 * The blocks of a session in order of their first set. Sets are read in their performed order (`position`); a grouped set
 * joins the block of its group, any other set the block of its exercise (`groups: false` reads every set as ungrouped). Grouping never changes a set's value or position.
 */
export function sessionBlocks(sets: ReadonlyArray<PerformedSet>, options: { groups?: boolean } = {}): SessionBlock[] {
  const useGroups = options.groups !== false;
  const blocks = new Map<string, SessionBlock>();
  for (const s of [...sets].sort((a, b) => a.position - b.position)) {
    const grouped = useGroups && s.groupId !== undefined;
    const key = grouped ? `g:${s.groupId}` : `e:${s.exerciseId}`;
    let block = blocks.get(key);
    if (!block) {
      block =
        grouped && s.groupId !== undefined
          ? { kind: 'superset', groupId: s.groupId, exercises: [], sets: [] }
          : { kind: 'exercise', exerciseId: s.exerciseId, exerciseName: s.exerciseName, sets: [] };
      blocks.set(key, block);
    }
    block.sets.push(s);
    if (block.kind === 'superset' && !block.exercises.some((e) => e.exerciseId === s.exerciseId)) {
      block.exercises.push({ exerciseId: s.exerciseId, exerciseName: s.exerciseName });
    }
  }
  return [...blocks.values()];
}

/**
 * Puts every set of two exercises of the draft into one group (Task 237, C-ST-41). When either exercise already has a
 * group, that group's id is kept and every set of the groups involved joins it, so two groups merge instead of splitting
 * an exercise; otherwise `newGroupId` is used. Values, units and positions are untouched.
 */
export function groupExercises(draft: WorkoutDraft, exerciseA: Uuid, exerciseB: Uuid, newGroupId: Uuid): WorkoutDraft {
  const named = new Set<Uuid>([exerciseA, exerciseB]);
  const existing = draft.sets.filter((s) => named.has(s.exerciseId) && s.groupId !== undefined);
  const groupIds = new Set(existing.map((s) => s.groupId));
  const target = existing[0]?.groupId ?? newGroupId;
  const ids = draft.sets
    .filter((s) => named.has(s.exerciseId) || (s.groupId !== undefined && groupIds.has(s.groupId)))
    .map((s) => s.id);
  return assignGroup(draft, ids, target);
}

/** Takes every set of one exercise out of its group (the other exercises of the group keep it). */
export function ungroupExercise(draft: WorkoutDraft, exerciseId: Uuid): WorkoutDraft {
  return clearGroup(
    draft,
    draft.sets.filter((s) => s.exerciseId === exerciseId).map((s) => s.id),
  );
}

/** The group a new set of the exercise joins: the group of its saved sets, or none. */
export function groupOfExercise(draft: Pick<WorkoutDraft, 'sets'>, exerciseId: Uuid): Uuid | undefined {
  return draft.sets.find((s) => s.exerciseId === exerciseId && s.groupId !== undefined)?.groupId;
}
