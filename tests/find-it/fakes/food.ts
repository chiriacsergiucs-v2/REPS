// In-memory food `data/` (ui-tests.md §2 rule 1): the same FoodData interface as production, with the server's
// behaviour the screens depend on: E computed exactly by the model (D-408), idempotent commands by operation id
// (BR-019), revisions (BR-020), soft delete and undo (D-342), copy lineage cleared for a deleted source (BR-014) and
// the atomic energy-only replacement (BR-013). `offline` answers as the device does with no connection (D-345);
// `dropAcks` stores the write and answers `unconfirmed`, as a lost acknowledgement does (D-317).
import type { FoodData } from '../../../src/domains/food/index.ts';
import {
  addDecimals,
  computePortionEnergy,
  type DayTotals,
  type FoodEntry,
  type FoodEntryInput,
} from '../../../src/domains/food/index.ts';
import type { Decimal } from '../../../src/shared/decimal.ts';
import type { AccountId, OperationId, Uuid } from '../../../src/shared/ids.ts';
import { err, ok } from '../../../src/shared/result.ts';
import type { CivilDate, IanaZone, Instant } from '../../../src/shared/time.ts';

export const OWNER = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId;

export type FoodCall = { name: string; operationId?: OperationId; payload?: unknown };

export interface FakeFood extends FoodData {
  entries: Map<string, FoodEntry>;
  calls: FoodCall[];
  /** Every request answers `offline` (navigator reports no connection). */
  offline: boolean;
  /** The next n writes are stored but answer `unconfirmed`. */
  dropAcks: number;
  /** Adds a confirmed entry as the server would hold it. */
  seed(
    entry: Omit<Partial<FoodEntry>, 'journalDate' | 'energyValue'> & { journalDate: string; energyValue: string },
  ): FoodEntry;
}

let counter = 0;
const nextId = (): Uuid => {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}` as Uuid;
};

export function fakeFood(options: { offline?: boolean } = {}): FakeFood {
  const receipts = new Map<string, { payload: string; result: unknown }>();
  const at = () => '2026-12-08T10:00:00.000Z' as Instant;

  function build(input: FoodEntryInput, id: Uuid, prior?: FoodEntry): FoodEntry {
    const energy =
      input.route === 'energy_only'
        ? input.labelEnergyValue
        : computePortionEnergy({
            labelEnergyValue: input.labelEnergyValue,
            basis: input.basis,
            portionQuantity: input.portionQuantity,
          });
    const value = typeof energy === 'string' ? energy : energy.ok ? energy.value : ('0' as Decimal);
    const label = input.route === 'energy_only' ? null : input;
    const copied = label?.copiedFrom ? fake.entries.get(label.copiedFrom) : undefined;
    return {
      id,
      clientId: OWNER,
      route: prior?.route ?? input.route,
      foodName: input.foodName ?? null,
      labelEnergyValue: input.labelEnergyValue,
      energyUnit: input.energyUnit,
      basis: label ? label.basis : 'whole_portion',
      preparationState: label ? label.preparationState : null,
      portionQuantity: label ? label.portionQuantity : null,
      portionMeasure: label ? label.portionMeasure : null,
      energyValue: value,
      proteinPerBasis: null,
      fatPerBasis: null,
      carbohydratePerBasis: null,
      journalDate: input.journalDate,
      entryZone: prior?.entryZone ?? input.entryZone,
      copiedFrom: prior ? prior.copiedFrom : copied && copied.deletedAt === null ? copied.id : null,
      replacedBy: null,
      recordedAt: prior?.recordedAt ?? at(),
      updatedAt: prior ? at() : null,
      deletedAt: null,
      revision: prior ? prior.revision + 1 : 1,
    };
  }

  /** BR-019: the same id and payload answer the stored result; offline sends nothing; dropAcks loses the answer. */
  async function command<T>(name: string, operationId: OperationId, payload: unknown, apply: () => T) {
    fake.calls.push({ name, operationId, payload });
    if (fake.offline) return err({ kind: 'offline' as const });
    const text = JSON.stringify(payload, (key, value: unknown) => (key === 'elapsedMs' ? undefined : value));
    const prior = receipts.get(operationId);
    let result: unknown;
    if (prior) result = prior.payload === text ? prior.result : err({ kind: 'operation_conflict' as const });
    else {
      result = apply();
      receipts.set(operationId, { payload: text, result });
    }
    if (fake.dropAcks > 0) {
      fake.dropAcks -= 1;
      return err({ kind: 'unconfirmed' as const });
    }
    return result as never;
  }

  const live = (id: Uuid) => {
    const entry = fake.entries.get(id);
    return entry && entry.deletedAt === null ? entry : undefined;
  };

  const fake: FakeFood = {
    entries: new Map(),
    calls: [],
    offline: options.offline ?? false,
    dropAcks: 0,
    seed(partial) {
      const entry: FoodEntry = {
        id: nextId(),
        clientId: OWNER,
        route: 'manual',
        foodName: null,
        labelEnergyValue: partial.energyValue as Decimal,
        energyUnit: 'kcal',
        basis: 'per_serving',
        preparationState: 'not_stated',
        portionQuantity: '1' as Decimal,
        portionMeasure: 'serving',
        proteinPerBasis: null,
        fatPerBasis: null,
        carbohydratePerBasis: null,
        entryZone: 'Europe/Bucharest' as IanaZone,
        copiedFrom: null,
        replacedBy: null,
        recordedAt: '2026-12-07T08:00:00.000Z' as Instant,
        updatedAt: null,
        deletedAt: null,
        revision: 1,
        ...partial,
        journalDate: partial.journalDate as CivilDate,
        energyValue: partial.energyValue as Decimal,
      };
      fake.entries.set(entry.id, entry);
      return entry;
    },
    saveFoodEntry(input, { operationId }) {
      return command('saveFoodEntry', operationId, input, () => {
        const entry = build(input, nextId());
        fake.entries.set(entry.id, entry);
        return ok(entry);
      });
    },
    reviseFoodEntry({ entryId, baseRevision, input }, { operationId }) {
      return command('reviseFoodEntry', operationId, { entryId, baseRevision, input }, () => {
        const cur = live(entryId);
        if (!cur) return err({ kind: 'not_found' as const });
        if (cur.revision !== baseRevision)
          return err({ kind: 'stale_revision' as const, currentRevision: cur.revision, current: cur });
        const next = build(input, cur.id, cur);
        fake.entries.set(cur.id, next);
        return ok(next);
      });
    },
    deleteFoodEntry({ entryId, baseRevision }, { operationId }) {
      return command('deleteFoodEntry', operationId, { entryId, baseRevision }, () => {
        const cur = fake.entries.get(entryId);
        if (!cur) return err({ kind: 'not_found' as const });
        if (cur.revision !== baseRevision)
          return err({ kind: 'stale_revision' as const, currentRevision: cur.revision, current: cur });
        const next = { ...cur, deletedAt: at(), revision: cur.revision + 1 };
        fake.entries.set(cur.id, next);
        return ok(next);
      });
    },
    undoDeleteFoodEntry({ entryId, baseRevision }, { operationId }) {
      return command('undoDeleteFoodEntry', operationId, { entryId, baseRevision }, () => {
        const cur = fake.entries.get(entryId);
        if (!cur) return err({ kind: 'not_found' as const });
        if (cur.replacedBy) return err({ kind: 'invalid' as const, field: 'route' as const, code: 'replaced' });
        if (cur.revision !== baseRevision)
          return err({ kind: 'stale_revision' as const, currentRevision: cur.revision, current: cur });
        const next = { ...cur, deletedAt: null, revision: cur.revision + 1 };
        fake.entries.set(cur.id, next);
        return ok(next);
      });
    },
    replaceEnergyOnlyEntry({ entryId, baseRevision, input }, { operationId }) {
      return command('replaceEnergyOnlyEntry', operationId, { entryId, baseRevision, input }, () => {
        const cur = live(entryId);
        if (!cur || cur.route !== 'energy_only') return err({ kind: 'not_found' as const });
        if (cur.revision !== baseRevision)
          return err({ kind: 'stale_revision' as const, currentRevision: cur.revision, current: cur });
        const replacement = build({ ...input, route: 'manual' }, nextId());
        fake.entries.set(replacement.id, replacement);
        fake.entries.set(cur.id, { ...cur, deletedAt: at(), replacedBy: replacement.id, revision: cur.revision + 1 });
        return ok({ replacement, replacedId: cur.id });
      });
    },
    async getFoodDay({ date, accountId }) {
      fake.calls.push({ name: 'getFoodDay', payload: date });
      if (fake.offline) return err({ kind: 'offline' });
      // The server also holds rows a trainer may read (food_entries_owner_or_granted); the owner read asks for its own (G-050).
      const entries = [...fake.entries.values()].filter(
        (e) => e.clientId === accountId && e.journalDate === date && e.deletedAt === null,
      );
      const lines: DayTotals['lines'] = [];
      for (const unit of ['kcal', 'kJ'] as const) {
        const mine = entries.filter((e) => e.energyUnit === unit);
        if (mine.length === 0) continue;
        const total = mine.reduce((sum, e) => addDecimals(sum, e.energyValue), '0' as Decimal);
        lines.push({ unit, totalUnrounded: total, entryCount: mine.length });
      }
      return ok({ entries, totals: { journalDate: date, lines } });
    },
    async getFoodEntry({ entryId, accountId }) {
      fake.calls.push({ name: 'getFoodEntry', payload: entryId });
      if (fake.offline) return err({ kind: 'offline' });
      const entry = fake.entries.get(entryId);
      return entry && entry.clientId === accountId && !entry.replacedBy ? ok(entry) : err({ kind: 'not_found' });
    },
  };
  return fake;
}
