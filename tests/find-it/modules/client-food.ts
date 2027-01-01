// The whole `/conexiuni` route as production mounts it, with the client's food day.
import './coaching.ts';
import './consent.ts';
import { CoachingRoute } from '../../../apps/web/src/app/screens-coaching.tsx';
import { addModule } from '../registry.tsx';

addModule({ parts: { CoachingRoute } });
