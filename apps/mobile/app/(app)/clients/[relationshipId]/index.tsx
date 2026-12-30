// Route /clients/:relationshipId (Task 709): a trainer's client page. The client's shared cycle parts (F-140) are passed
// in from here: coaching does not read the health domain.
import { healthData } from '@reps/domain-health';
import { civilDateAt, deviceZone } from '@reps/shared/time';
import { ClientScreen } from '../../../../src/features/coaching/index.ts';
import { FEATURE_F_140 } from '../../../../src/features/feature-constants.ts';
import { TrainerCycleSection } from '../../../../src/features/health/index.ts';
import { nowInstant } from '../../../../src/features/journal-context.ts';

export default function Route() {
  return (
    <ClientScreen
      cycle={(clientId, online) =>
        FEATURE_F_140 ? (
          <TrainerCycleSection
            data={healthData}
            clientId={clientId}
            today={civilDateAt(nowInstant(), deviceZone())}
            online={online}
          />
        ) : null
      }
    />
  );
}
