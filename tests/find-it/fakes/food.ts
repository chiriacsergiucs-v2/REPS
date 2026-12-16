// In-memory food `data/` (ui-tests.md §2 rule 1): the same FoodData interface as production, with the server's
// behaviour the screens depend on: E computed exactly by the model (D-408), idempotent commands by operation id
// (BR-019), revisions (BR-020), soft delete and undo (D-342), copy lineage cleared for a deleted source (BR-014) and
// the atomic energy-only replacement (BR-013). `offline` answers as the device does with no connection (D-345);
// `dropAcks` stores the write and answers `unconfirmed`, as a lost acknowledgement does (D-317).
import type { FoodData } from '../../../apps/web/src/domains/food/index.ts';
import {
  addDecimals,
  computePortionEnergy,
  NUTRIENT_KEYS,
  type DayNutrients,
  type DayTotals,
  type FoodEntry,
  type FoodEntryInput,
  type FoodGoal,
  type Fast,
  type NutrientTarget,
  type WaterEntry,
} from '../../../apps/web/src/domains/food/index.ts';
import {
  MACRO_KEYS,
  multiplyDecimals,
  perBasisField,
  type DayMacros,
} from '../../../apps/web/src/domains/food/model/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { AccountId, OperationId, Uuid } from '../../../apps/web/src/shared/ids.ts';
import { err, ok } from '../../../apps/web/src/shared/result.ts';
import type { CivilDate, IanaZone, Instant } from '../../../apps/web/src/shared/time.ts';

export const OWNER = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId;

export type FoodCall = { name: string; operationId?: OperationId; payload?: unknown };

export interface FakeFood extends FoodData {
  entries: Map<string, FoodEntry>;
  calls: FoodCall[];
  /** Every request answers `offline` (navigator reports no connection). */
  offline: boolean;
  /** The next n writes are stored but answer `unconfirmed`. */
  dropAcks: number;
  /** Water entries and fasts as the server holds them (F-091, F-092). */
  water: Map<string, WaterEntry>;
  fasts: Map<string, Fast>;
  /** Goals and targets as the server holds them (F-093, F-095); a test adds a trainer goal here. */
  goals: FoodGoal[];
  targets: NutrientTarget[];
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
      fibrePerBasis: label?.fibrePerBasis ?? null,
      sugarsPerBasis: label?.sugarsPerBasis ?? null,
      saltPerBasis: label?.saltPerBasis ?? null,
      saturatedFatPerBasis: label?.saturatedFatPerBasis ?? null,
      cholesterolPerBasis: label?.cholesterolPerBasis ?? null,
      sodiumPerBasis: label?.sodiumPerBasis ?? null,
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
    water: new Map(),
    fasts: new Map(),
    goals: [],
    targets: [],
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
        fibrePerBasis: null,
        sugarsPerBasis: null,
        saltPerBasis: null,
        saturatedFatPerBasis: null,
        cholesterolPerBasis: null,
        sodiumPerBasis: null,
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
    repeatFoodEntry({ sourceId, dates }, { operationId }) {
      // C-FO-34 (BR-049, D-513): 1 to 7 distinct dates, more refused and never cut; one copy per date.
      return command('repeatFoodEntry', operationId, { sourceId, dates }, () => {
        if (dates.length === 0) return err({ kind: 'invalid' as const, field: 'dates' as const, code: 'required' });
        if (dates.length > 7) return err({ kind: 'invalid' as const, field: 'dates' as const, code: 'too_many' });
        if (new Set(dates).size !== dates.length)
          return err({ kind: 'invalid' as const, field: 'dates' as const, code: 'duplicate' });
        const source = live(sourceId);
        if (!source) return err({ kind: 'not_found' as const });
        const created = [...dates].sort().map((journalDate) => {
          const copy: FoodEntry = {
            ...source,
            id: nextId(),
            route: source.route === 'energy_only' ? 'energy_only' : 'copy',
            journalDate,
            copiedFrom: source.id,
            recordedAt: at(),
            updatedAt: null,
            revision: 1,
          };
          fake.entries.set(copy.id, copy);
          return copy;
        });
        return ok(created);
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
    saveWaterEntry(input, { operationId }) {
      return command('saveWaterEntry', operationId, input, () => {
        if (!Number.isSafeInteger(input.amountMl) || input.amountMl <= 0)
          return err({ kind: 'invalid' as const, field: 'amountMl' as const, code: 'whole_positive' });
        const entry: WaterEntry = { id: nextId(), clientId: OWNER, ...input, deletedAt: null, revision: 1 };
        fake.water.set(entry.id, entry);
        return ok(entry);
      });
    },
    deleteWaterEntry({ entryId, baseRevision, deleted }, { operationId }) {
      return command('deleteWaterEntry', operationId, { entryId, baseRevision, deleted }, () => {
        const cur = fake.water.get(entryId);
        if (!cur) return err({ kind: 'not_found' as const });
        if (cur.revision !== baseRevision)
          return err({ kind: 'stale_revision' as const, currentRevision: cur.revision, current: cur });
        const next = { ...cur, deletedAt: deleted ? at() : null, revision: cur.revision + 1 };
        fake.water.set(cur.id, next);
        return ok(next);
      });
    },
    async getWaterDay({ date, accountId }) {
      fake.calls.push({ name: 'getWaterDay', payload: date });
      if (fake.offline) return err({ kind: 'offline' });
      const entries = [...fake.water.values()].filter(
        (e) => e.clientId === accountId && e.journalDate === date && e.deletedAt === null,
      );
      return ok({ entries, totalMl: entries.reduce((sum, e) => sum + e.amountMl, 0) });
    },
    startFast({ startedAt }, { operationId }) {
      return command('startFast', operationId, { startedAt }, () => {
        const open = [...fake.fasts.values()].find((f) => f.endedAt === null);
        if (open) return err({ kind: 'already_open' as const, current: open });
        const fast: Fast = { id: nextId(), clientId: OWNER, startedAt, endedAt: null, revision: 1 };
        fake.fasts.set(fast.id, fast);
        return ok(fast);
      });
    },
    endFast({ fastId, endedAt }, { operationId }) {
      return command('endFast', operationId, { fastId, endedAt }, () => {
        const cur = fake.fasts.get(fastId);
        if (!cur) return err({ kind: 'not_found' as const });
        if (cur.endedAt !== null) return err({ kind: 'not_open' as const });
        if (Date.parse(endedAt) < Date.parse(cur.startedAt)) return err({ kind: 'end_before_start' as const });
        const next = { ...cur, endedAt, revision: cur.revision + 1 };
        fake.fasts.set(cur.id, next);
        return ok(next);
      });
    },
    reviseFast({ fastId, baseRevision, startedAt, endedAt }, { operationId }) {
      return command('reviseFast', operationId, { fastId, baseRevision, startedAt, endedAt }, () => {
        const cur = fake.fasts.get(fastId);
        if (!cur) return err({ kind: 'not_found' as const });
        if (cur.revision !== baseRevision)
          return err({ kind: 'stale_revision' as const, currentRevision: cur.revision, current: cur });
        if (endedAt !== null && Date.parse(endedAt) < Date.parse(startedAt))
          return err({ kind: 'end_before_start' as const });
        const next = { ...cur, startedAt, endedAt, revision: cur.revision + 1 };
        fake.fasts.set(cur.id, next);
        return ok(next);
      });
    },
    async getFasts() {
      fake.calls.push({ name: 'getFasts' });
      if (fake.offline) return err({ kind: 'offline' });
      return ok([...fake.fasts.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt)));
    },
    saveGoal(input, { operationId }) {
      return command('saveGoal', operationId, input, () => {
        if (!(Number(input.energy.value) > 0))
          return err({ kind: 'invalid' as const, field: 'energy' as const, code: 'required_positive' });
        const goal: FoodGoal = {
          id: nextId(),
          clientId: OWNER,
          setBy: OWNER,
          energy: input.energy,
          proteinG: input.proteinG ?? null,
          fatG: input.fatG ?? null,
          carbohydrateG: input.carbohydrateG ?? null,
          effectiveFrom: input.effectiveFrom,
          revision: 1,
        };
        fake.goals.push(goal);
        return ok(goal);
      });
    },
    async getGoals() {
      fake.calls.push({ name: 'getGoals' });
      if (fake.offline) return err({ kind: 'offline' });
      return ok([...fake.goals].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)));
    },
    async getDayNutrients({ date, accountId }) {
      fake.calls.push({ name: 'getDayNutrients', payload: date });
      if (fake.offline) return err({ kind: 'offline' });
      const entries = [...fake.entries.values()].filter(
        (e) => e.clientId === accountId && e.journalDate === date && e.deletedAt === null,
      );
      const lines: DayNutrients['lines'] = [];
      if (entries.length > 0) {
        for (const nutrient of NUTRIENT_KEYS) {
          let total = '0' as Decimal;
          let withValue = 0;
          for (const entry of entries) {
            const value = entry[perBasisField(nutrient)];
            if (value === null || entry.portionQuantity === null) continue;
            const factor = (entry.basis === 'per_serving' ? '1' : '0.01') as Decimal;
            total = addDecimals(total, multiplyDecimals(multiplyDecimals(value, entry.portionQuantity), factor));
            withValue += 1;
          }
          lines.push({ nutrient, total, entriesWithValue: withValue, entriesWithout: entries.length - withValue });
        }
      }
      return ok({ journalDate: date, lines });
    },
    async getDayMacros({ date, accountId }) {
      if (fake.offline) return err({ kind: 'offline' });
      const entries = [...fake.entries.values()].filter(
        (e) => e.clientId === accountId && e.journalDate === date && e.deletedAt === null,
      );
      const lines: DayMacros['lines'] = [];
      if (entries.length > 0) {
        for (const macro of MACRO_KEYS) {
          let total = '0' as Decimal;
          let withValue = 0;
          for (const entry of entries) {
            const value = entry[`${macro}PerBasis`];
            if (value === null || entry.portionQuantity === null) continue;
            const factor = (entry.basis === 'per_serving' ? '1' : '0.01') as Decimal;
            total = addDecimals(total, multiplyDecimals(multiplyDecimals(value, entry.portionQuantity), factor));
            withValue += 1;
          }
          lines.push({ macro, total, entriesWithValue: withValue, entriesWithout: entries.length - withValue });
        }
      }
      return ok({ journalDate: date, lines });
    },
    saveNutrientTarget(input, { operationId }) {
      return command('saveNutrientTarget', operationId, input, () => {
        if (!(Number(input.amount) > 0))
          return err({ kind: 'invalid' as const, field: 'amount' as const, code: 'required_positive' });
        const target: NutrientTarget = {
          id: nextId(),
          clientId: OWNER,
          nutrient: input.nutrient,
          amount: input.amount,
          unit: input.unit,
          weekday: input.weekday ?? null,
          effectiveFrom: input.effectiveFrom,
          revision: 1,
        };
        fake.targets.push(target);
        return ok(target);
      });
    },
    async getNutrientTargets() {
      fake.calls.push({ name: 'getNutrientTargets' });
      if (fake.offline) return err({ kind: 'offline' });
      return ok([...fake.targets].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)));
    },
  };
  return fake;
}
