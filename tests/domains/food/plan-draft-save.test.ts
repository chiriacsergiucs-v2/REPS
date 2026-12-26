// Task 317: a generated draft becomes a stored plan through draftToPlanInput and saveGeneratedDraft.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.runCommand,
}));

const { draftToPlanInput, saveGeneratedDraft } = await import('@reps/domain-food');
type Draft = Parameters<typeof draftToPlanInput>[0];

const recipe = (id: string) => ({ id }) as Draft['days'][number]['meals'][number];
const day = (date: string) => ({
  date: date as CivilDate,
  dayType: 'easy' as const,
  target: {} as Draft['days'][number]['target'],
  meals: [recipe('r1'), recipe('r2')],
});
const draft: Draft = { status: 'draft', days: [day('2026-12-09'), day('2026-12-10')] };
const choices = {
  mealSlotIds: ['s1', 's2'] as Uuid[],
  portions: { r1: '100' as Decimal, r2: '250' as Decimal },
};
const opts = { operationId: 'op-1' as OperationId, accountId: 'acc' as AccountId };

beforeEach(() => door.runCommand.mockReset());

describe('Task 317 draftToPlanInput', () => {
  test('one item per meal of each day, in the week of the first day', () => {
    const done = draftToPlanInput(draft, choices);
    expect(done.ok && done.value).toEqual({
      weekStart: '2026-12-07',
      source: 'generator',
      items: [
        { weekday: 3, mealSlotId: 's1', recipeId: 'r1', portion: '100' },
        { weekday: 3, mealSlotId: 's2', recipeId: 'r2', portion: '250' },
        { weekday: 4, mealSlotId: 's1', recipeId: 'r1', portion: '100' },
        { weekday: 4, mealSlotId: 's2', recipeId: 'r2', portion: '250' },
      ],
    });
  });

  test.each([
    [{ status: 'draft', days: [] } as Draft, choices, { kind: 'empty_draft' }],
    [draft, { ...choices, mealSlotIds: ['s1'] as Uuid[] }, { kind: 'missing_slot', meal: 1 }],
    [draft, { ...choices, portions: { r1: '100' as Decimal } }, { kind: 'missing_portion', recipeId: 'r2' }],
  ])('a draft that cannot be stored is a typed error and sends nothing (%#)', async (input, given, error) => {
    expect(draftToPlanInput(input, given)).toEqual({ ok: false, error });
    expect(await saveGeneratedDraft(input, given, opts)).toEqual({ ok: false, error });
    expect(door.runCommand).not.toHaveBeenCalled();
  });

  test('a storable draft is sent once through the plan command', async () => {
    door.runCommand.mockResolvedValue({ ok: false, error: { kind: 'unconfirmed' } });
    await saveGeneratedDraft(draft, choices, opts);
    expect(door.runCommand).toHaveBeenCalledTimes(1);
  });
});
