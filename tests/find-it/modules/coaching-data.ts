// Coaching's fakes: notes, comments and the trainer reads, for one trainer–client pair that shares nothing.
import { fakeCoaching, fakeTrainerReads } from '../fakes/coaching.ts';
import type { AccountId } from '@reps/shared/ids';
import { addModule } from '../registry.tsx';

/** The account the harness signs in (setup.tsx CLIENT). */
const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId;

addModule({
  data: () => {
    const reads = fakeTrainerReads({ readable: () => false, nutritionReadable: () => false });
    return {
      coaching: fakeCoaching({ me: ME, role: 'client' }),
      strengthTrainer: reads.strength,
      foodTrainer: reads.food,
    };
  },
});
