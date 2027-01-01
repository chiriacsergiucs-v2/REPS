// Production's `data/` of every domain and what each does as the session changes (services.tsx `SessionHooks`). In the
// start chunk; main.tsx gives them to App.
import { checkClientVersion } from '@reps/backend';
import { coachingData, coachingQuestionnaire } from '@reps/domain-coaching';
import { consentData } from '@reps/domain-consent';
import { foodData, foodTrainerReads } from '@reps/domain-food';
import { identityData, signInLinkData } from '@reps/domain-identity';
import { strengthData, strengthTrainerReads } from '@reps/domain-strength';
import { transferData } from '@reps/domain-transfer';
import type { Instant } from '@reps/shared/time';
import type { AppData, AppServices } from './services.tsx';
import { consentSession } from './session-consent.ts';
import { foodSession } from './session-food.ts';
import { resendAndKeep, transferSession } from './session-transfer.ts';

export { resendAndKeep };

export const defaultData: AppData = {
  identity: identityData,
  signInLink: signInLinkData,
  food: foodData,
  consent: consentData,
  strength: strengthData,
  transfer: transferData,
  coaching: coachingData,
  questionnaire: coachingQuestionnaire,
  strengthTrainer: strengthTrainerReads,
  foodTrainer: foodTrainerReads,
  checkClientVersion: () => checkClientVersion(),
  resendPending: (accountId) => resendAndKeep(accountId),
};

export const defaultServices: AppServices = {
  now: () => new Date().toISOString() as Instant,
  data: defaultData,
  hooks: [consentSession, transferSession, foodSession],
};
