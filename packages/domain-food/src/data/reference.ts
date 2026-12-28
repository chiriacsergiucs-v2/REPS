// The reads of the day's vitamins, minerals and EFSA values (Task 933; C-FO-105) and the person's age and sex (C-FO-106).
// The reference values and the catalog are public reference data every signed-in user reads; nothing is written to the
// server. Age and sex stay in the same-device store (data minimisation): they are never sent.
import { query, type ReadFault } from '@reps/backend';
import { referenceProfileStore, type DraftStoreError, type StorageUnavailable } from '@reps/device';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import {
  REFERENCE_NUTRIENTS,
  REFERENCE_SOURCE,
  type CatalogExtras,
  type ProductMicronutrients,
  type ReferenceProfile,
  type ReferenceRow,
} from '../model/index.ts';

export type FoodReferenceReads = {
  /** The EFSA rows of the compared nutrients. */
  readReferenceRows(): Promise<Result<ReferenceRow[], ReadFault>>;
  /** Per product id the catalog's vitamins and minerals per 100 g. */
  readMicronutrients(productIds: readonly Uuid[]): Promise<Result<ProductMicronutrients, ReadFault>>;
  /** Both null when nothing was chosen on this device. */
  readProfile(accountId: AccountId): Promise<Result<ReferenceProfile, DraftStoreError>>;
  /** A full replace; with both null the record is removed. */
  saveProfile(accountId: AccountId, profile: ReferenceProfile): Promise<Result<null, StorageUnavailable>>;
  forgetProfile(accountId: AccountId): Promise<Result<null, StorageUnavailable>>;
};

const ROW_COLUMNS = 'nutrient,population,ageFrom:age_from,ageTo:age_to,ageUnit:age_unit,sex,cells';

type ProfileRecord = ReferenceProfile & { accountId: AccountId };

function parseProfile(raw: Record<string, unknown>): ProfileRecord | null {
  const { accountId, age, sex } = raw;
  if (age !== null && !(typeof age === 'number' && Number.isInteger(age) && age >= 1 && age <= 999)) return null;
  if (sex !== null && sex !== 'male' && sex !== 'female') return null;
  return { accountId: accountId as AccountId, age, sex };
}

export const foodReferenceReads: FoodReferenceReads = {
  async readReferenceRows() {
    const found = await Promise.all(
      REFERENCE_NUTRIENTS.map((nutrient) =>
        query<ReferenceRow>('food_reference_values', ROW_COLUMNS, { nutrient: REFERENCE_SOURCE[nutrient].name }),
      ),
    );
    const rows: ReferenceRow[] = [];
    for (const read of found) {
      if (!read.ok) return read;
      rows.push(...read.value);
    }
    return ok(rows);
  },
  async readMicronutrients(productIds) {
    const ids = [...new Set(productIds)];
    const found = await Promise.all(
      ids.map((id) =>
        query<{ id: string; micronutrients: CatalogExtras['micronutrients'] }>(
          'food_catalog_products',
          'id,micronutrients',
          { id },
        ),
      ),
    );
    const products = new Map<string, CatalogExtras['micronutrients']>();
    for (const read of found) {
      if (!read.ok) return read;
      for (const row of read.value) products.set(row.id, row.micronutrients);
    }
    return ok(products);
  },
  async readProfile(accountId) {
    const found = await referenceProfileStore.get<ProfileRecord>(accountId, parseProfile);
    if (!found.ok) return err(found.error);
    return ok({ age: found.value?.age ?? null, sex: found.value?.sex ?? null });
  },
  async saveProfile(accountId, { age, sex }) {
    if (age === null && sex === null) return referenceProfileStore.remove(accountId);
    const saved = await referenceProfileStore.put<ProfileRecord>({ accountId, age, sex });
    return saved.ok ? ok(null) : saved;
  },
  forgetProfile: (accountId) => referenceProfileStore.remove(accountId),
};
