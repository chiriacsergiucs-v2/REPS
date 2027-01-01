// The account's body profile, written by the setup wizard. No birth date is kept, only the age in years.
import type { Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import type { AccountId } from '@reps/shared/ids';
import type { ActivityFactor, BodySex, BodyStatsField } from './body-stats.ts';

/** What a save sends. `healthFlag` is true when the screening was answered yes or skipped. */
export type BodyProfileInput = {
  sex: BodySex | null;
  ageYears: number | null;
  heightCm: Decimal | null;
  weightKg: Decimal | null;
  activityFactor: ActivityFactor | null;
  healthFlag: boolean;
};

export type BodyProfile = BodyProfileInput & { accountId: AccountId; revision: number; updatedAt: string };

export type BodyProfileError = Invalid<BodyStatsField | 'input'>;
