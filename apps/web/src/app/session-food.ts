// What food does as the session changes (services.tsx `SessionHooks`).
import { foodReferenceReads } from '@reps/domain-food';
import type { SessionHooks } from './services.tsx';

export const foodSession: SessionHooks = {
  // Age and sex leave the device (Task 933).
  beforeSignOut: async (accountId) => {
    await foodReferenceReads.forgetProfile(accountId);
  },
};
