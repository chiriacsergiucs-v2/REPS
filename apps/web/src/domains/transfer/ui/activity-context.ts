// What the shell hands the activity screens (F-126). Apart from `TransferContext` so the CSV wizard's context, its
// fakes and its tests stay as they are (Task 276 AC 3). In-app paths are built by src/app from its route constants.
import type { ActivityData, FitDecoded } from '@reps/domain-transfer';
import type { AccountId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';

export interface ActivityNav {
  /** The file step of the activity import. */
  importFile: string;
  /** The imported list with the preferred source. */
  list: string;
  account: string;
  href(path: string): string;
  go(path: string, options?: { replace?: boolean }): void;
}

export interface ActivityContext {
  data: ActivityData;
  /** Decodes the bytes of a FIT file on this device (the platform's decoder, loaded on first use; Task 275). */
  decodeFit(bytes: Uint8Array): Promise<Result<FitDecoded, { kind: 'fit_unreadable' }>>;
  accountId: AccountId;
  online: boolean;
  nav: ActivityNav;
}
