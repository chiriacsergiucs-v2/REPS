// Task 768 (C-ST-46, C-ST-47): backendEquipmentTags sends the typed command names and arguments and reads
// `equipmentTags` and `equipmentNeeded` under their column aliases; backendServer.listExercises reads equipment_needed.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { RpcOutcome, Send } from '@reps/backend';
import { pendingCommands, type PendingCommand } from '@reps/device';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

const door = vi.hoisted(() => ({ query: vi.fn(), queryAll: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  queryAll: door.queryAll,
}));

const { backendEquipmentTags, backendServer } = await import('@reps/domain-strength/data');

const ACCOUNT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const OP = '0a000000-0000-4000-8000-000000000001' as OperationId;
const LOCATION = 'bb000000-0000-4000-8000-000000000001' as Uuid;
const EXERCISE = 'ee000000-0000-4000-8000-000000000001' as Uuid;
const now = () => '2026-12-31T10:00:00.000Z' as Instant;

type Call = { name: string; args: Record<string, unknown> };
function fakeSend(answer: () => RpcOutcome) {
  const calls: Call[] = [];
  const send: Send = async (name, args) => {
    calls.push({ name, args });
    return answer();
  };
  return { calls, send };
}
const opts = (send: Send) => ({ operationId: OP, accountId: ACCOUNT, send, now }) as never;
const confirmed = (value: unknown): RpcOutcome => ({ kind: 'answer', body: { ok: true, value } });

/** An in-memory pending store, as the web app's IndexedDB one would be. */
function memoryPending() {
  const records = new Map<string, PendingCommand>();
  Object.assign(pendingCommands, {
    put: async (c: PendingCommand) => (records.set(c.operationId, c), { ok: true, value: c }),
    remove: async (id: OperationId) => (records.delete(id), { ok: true, value: null }),
    list: async () => ({ ok: true, value: [...records.values()] }),
  });
}

beforeEach(() => {
  door.query.mockReset();
  door.queryAll.mockReset();
  memoryPending();
});

describe('Task 768 backendEquipmentTags reads', () => {
  test('locations reads strength_locations with the equipmentTags alias', async () => {
    const rows = [{ id: LOCATION, name: 'Sala', revision: 2, equipmentTags: ['bara', 'rack'] }];
    door.query.mockResolvedValue({ ok: true, value: rows });
    expect(await backendEquipmentTags.locations()).toEqual({ ok: true, value: rows });
    expect(door.query).toHaveBeenCalledWith('strength_locations', 'id,name,revision,equipmentTags:equipment_tags');
  });

  test('listExercises reads strength_my_exercises with the equipmentNeeded alias, paged by id', async () => {
    const rows = [{ id: EXERCISE, name: 'Genuflexiuni', revision: 1, equipmentNeeded: ['bara'] }];
    door.queryAll.mockResolvedValue({ ok: true, value: rows });
    expect(await backendServer.listExercises()).toEqual({ ok: true, value: rows });
    expect(door.queryAll).toHaveBeenCalledWith(
      'strength_my_exercises',
      'id,name,revision,equipmentNeeded:equipment_needed,catalogExerciseId:catalog_exercise_id',
      'id',
    );
  });

  test('a read that fails is a typed error, not rows', async () => {
    door.query.mockResolvedValue({ ok: false, error: { kind: 'offline' } });
    const result = await backendEquipmentTags.locations();
    expect(result.ok).toBe(false);
  });
});

describe('Task 768 backendEquipmentTags commands', () => {
  test('setLocationEquipment sends strength_set_location_equipment with the typed arguments and the operation id', async () => {
    const saved = { id: LOCATION, name: 'Sala', revision: 3, equipmentTags: ['bara'] };
    const server = fakeSend(() => confirmed(saved));
    const result = await backendEquipmentTags.setLocationEquipment(
      { locationId: LOCATION, baseRevision: 2, tags: ['bara'] },
      opts(server.send),
    );
    expect(result).toEqual({ ok: true, value: saved });
    expect(server.calls).toEqual([
      {
        name: 'strength_set_location_equipment',
        args: { p_location_id: LOCATION, p_base_revision: 2, p_tags: ['bara'], p_operation_id: OP },
      },
    ]);
  });

  test('createLocation sends strength_create_location with the name and the operation id (Task 294, C-ST-35)', async () => {
    const answer = { location: { id: LOCATION, name: 'Sala', revision: 1 }, created: true };
    const server = fakeSend(() => confirmed(answer));
    expect(await backendEquipmentTags.createLocation('Sala', opts(server.send))).toEqual({ ok: true, value: answer });
    expect(server.calls).toEqual([{ name: 'strength_create_location', args: { p_name: 'Sala', p_operation_id: OP } }]);
  });

  test('setExerciseEquipment sends strength_set_exercise_equipment with the typed arguments and the operation id', async () => {
    const saved = { id: EXERCISE, name: 'Genuflexiuni', revision: 2, equipmentNeeded: [] };
    const server = fakeSend(() => confirmed(saved));
    const result = await backendEquipmentTags.setExerciseEquipment(
      { exerciseId: EXERCISE, baseRevision: 1, tags: [] },
      opts(server.send),
    );
    expect(result).toEqual({ ok: true, value: saved });
    expect(server.calls).toEqual([
      {
        name: 'strength_set_exercise_equipment',
        args: { p_exercise_id: EXERCISE, p_base_revision: 1, p_tags: [], p_operation_id: OP },
      },
    ]);
  });

  test('a retry resends the same command with the same operation id and input', async () => {
    const server = fakeSend(() => confirmed({ id: LOCATION, name: 'Sala', revision: 3, equipmentTags: ['x'] }));
    const input = { locationId: LOCATION, baseRevision: 2, tags: ['x'] };
    await backendEquipmentTags.setLocationEquipment(input, opts(server.send));
    await backendEquipmentTags.setLocationEquipment(input, opts(server.send));
    expect(server.calls[1]).toEqual(server.calls[0]);
  });

  test('an unconfirmed answer is never ok', async () => {
    const server = fakeSend(() => ({ kind: 'unconfirmed' }));
    const result = await backendEquipmentTags.setExerciseEquipment(
      { exerciseId: EXERCISE, baseRevision: 1, tags: ['a'] },
      opts(server.send),
    );
    expect(result.ok).toBe(false);
  });
});
