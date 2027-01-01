// Trainer-authored plans adapter (Task 1020, F-011): commands through the command layer (operation id, typed errors) and
// reads under row-level security, so the database decides what each account reads (ADR-009): the trainer their own
// plans, the client only the plan versions assigned to them while the relationship is accepted. Kept apart from
// `CoachingData` so the existing screens and their fakes are unchanged.
import {
  overwrites,
  query,
  readError,
  runCommand,
  type CommandError,
  type ReadError,
  type RunOptions,
} from '@reps/backend';
import type { Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, Instant } from '@reps/shared/time';
import type { AssignedWorkout, CoachingPlan, PlanAssignment, PlanContent, PlanField } from '../model/plan.ts';

export type PlanError = Invalid<PlanField | 'dueDate' | 'assignmentId'> | NotFound | StaleRevision<CoachingPlan>;
type Opts = Pick<RunOptions, 'operationId' | 'accountId'>;
type Answer<T> = Promise<Result<T, CommandError<PlanError>>>;

export interface CoachingPlans {
  /** The trainer's own plans with their latest content, by name. */
  listPlans(input: { trainerId: AccountId }): Promise<Result<CoachingPlan[], ReadError>>;
  /** Without `planId` a create; with it, `baseRevision` is the revision the trainer saw. */
  savePlan(
    input: { planId?: Uuid; baseRevision?: number; name: string; content: PlanContent },
    opts: Opts,
  ): Answer<CoachingPlan>;
  /** Removes the plan with its assignments. */
  deletePlan(input: { planId: Uuid }, opts: Opts): Answer<{ planId: Uuid }>;
  /** The assignments the trainer made of one plan, soonest first; the latest-dated `ASSIGNMENTS_READ` at most. */
  listAssignments(input: { trainerId: AccountId; planId: Uuid }): Promise<Result<PlanAssignment[], ReadError>>;
  /** The latest version, to one accepted client, for one day. */
  assignPlan(input: { planId: Uuid; clientId: AccountId; dueDate: CivilDate }, opts: Opts): Answer<PlanAssignment>;
  unassignPlan(input: { assignmentId: Uuid }, opts: Opts): Answer<{ assignmentId: Uuid }>;
  /** The signed-in client moves their own upcoming assignment; the original date and counted week stay. */
  moveAssignment(input: { assignmentId: Uuid; dueDate: CivilDate }, opts: Opts): Answer<PlanAssignment>;
  /** The workouts assigned to the signed-in client, soonest first; the latest-dated `ASSIGNMENTS_READ` at most. */
  listAssignedWorkouts(input: { clientId: AccountId }): Promise<Result<AssignedWorkout[], ReadError>>;
}

type PlanRow = { id: Uuid; name: string; revision: number; createdAt?: Instant; updatedAt?: Instant | null };
type VersionRow = { planId: Uuid; version: number; content: PlanContent };
const PLAN_COLUMNS = 'id, name, revision, createdAt:created_at, updatedAt:updated_at';
const VERSION_COLUMNS = 'planId:plan_id, version, content';
const ASSIGNMENT_COLUMNS =
  'id, planId:plan_id, version, relationshipId:relationship_id, clientId:client_id, ' +
  'originalDueDate:original_due_date, dueDate:due_date, countedWeek:counted_week, assignedAt:assigned_at';

/** One newest-first page, so years of past assignments never make the read `truncated`. */
const ASSIGNMENTS_READ = 500;
const readAssignments = (equals: Record<string, string>) =>
  query<PlanAssignment>(
    'coaching_plan_assignments',
    ASSIGNMENT_COLUMNS,
    equals,
    undefined,
    { column: 'due_date', ascending: false },
    { from: 0, size: ASSIGNMENTS_READ },
  );

const byDueDate = (a: PlanAssignment, b: PlanAssignment): number =>
  a.dueDate.localeCompare(b.dueDate) || a.assignedAt.localeCompare(b.assignedAt);

export const coachingPlans: CoachingPlans = {
  async listPlans({ trainerId }) {
    const [plans, versions] = await Promise.all([
      query<PlanRow>('coaching_plans', PLAN_COLUMNS, { trainer_id: trainerId }),
      query<VersionRow>('coaching_plan_latest_versions', VERSION_COLUMNS, { trainer_id: trainerId }),
    ]);
    if (!plans.ok) return err(readError(plans.error));
    if (!versions.ok) return err(readError(versions.error));
    const latest = new Map(versions.value.map((row) => [row.planId, row]));
    return ok(
      plans.value
        .flatMap((plan) => {
          const row = latest.get(plan.id);
          // Deleted between the two reads: no content, so not a plan any more.
          if (!row) return [];
          const { createdAt, updatedAt, ...rest } = plan;
          const saved = updatedAt ?? createdAt;
          return [{ ...rest, version: row.version, content: row.content, ...(saved ? { updatedAt: saved } : {}) }];
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'ro')),
    );
  },
  savePlan: ({ planId, baseRevision, name, content }, opts) =>
    runCommand<CoachingPlan, PlanError>(
      'coaching_save_plan',
      { p_plan: { ...(planId ? { planId, baseRevision } : {}), name, content } },
      planId ? { ...opts, overwrites: overwrites('plan', planId) } : opts,
    ),
  deletePlan: ({ planId }, opts) =>
    runCommand<{ planId: Uuid }, PlanError>('coaching_delete_plan', { p_plan_id: planId }, opts),
  async listAssignments({ trainerId, planId }) {
    const rows = await readAssignments({ trainer_id: trainerId, plan_id: planId });
    return rows.ok ? ok([...rows.value].sort(byDueDate)) : err(readError(rows.error));
  },
  assignPlan: ({ planId, clientId, dueDate }, opts) =>
    runCommand<PlanAssignment, PlanError>(
      'coaching_assign_plan',
      { p_plan_id: planId, p_client_id: clientId, p_due_date: dueDate },
      opts,
    ),
  unassignPlan: ({ assignmentId }, opts) =>
    runCommand<{ assignmentId: Uuid }, PlanError>('coaching_unassign_plan', { p_assignment_id: assignmentId }, opts),
  moveAssignment: ({ assignmentId, dueDate }, opts) =>
    runCommand<PlanAssignment, PlanError>(
      'coaching_move_assignment',
      { p_assignment_id: assignmentId, p_due_date: dueDate },
      { ...opts, overwrites: overwrites('planAssignment', assignmentId) },
    ),
  async listAssignedWorkouts({ clientId }) {
    const assignments = await readAssignments({ client_id: clientId });
    if (!assignments.ok) return err(readError(assignments.error));
    if (assignments.value.length === 0) return ok([]);
    // Row-level security leaves only the plans and versions assigned to this client, and the account's own as trainer.
    const planIds = [...new Set(assignments.value.map((a) => a.planId))];
    const [plans, versions] = await Promise.all([
      query<PlanRow>('coaching_plans', PLAN_COLUMNS, { id: planIds }),
      query<VersionRow>('coaching_plan_versions', VERSION_COLUMNS, { plan_id: planIds }),
    ]);
    if (!plans.ok) return err(readError(plans.error));
    if (!versions.ok) return err(readError(versions.error));
    const names = new Map(plans.value.map((p) => [p.id, p.name]));
    const contents = new Map(versions.value.map((v) => [`${v.planId}:${v.version}`, v.content]));
    return ok(
      [...assignments.value].sort(byDueDate).flatMap((a) => {
        const name = names.get(a.planId);
        const content = contents.get(`${a.planId}:${a.version}`);
        return name !== undefined && content ? [{ ...a, name, content }] : [];
      }),
    );
  },
};
