// Coaching's screens and fakes, with consent's fake: coaching reads the connections (domains.md, coaching -> consent).
// The client's food day (RT-23) is food's: `client-food.ts`.
import './coaching-data.ts';
import { createElement } from 'react';
import { coachingScreen } from '../../../apps/web/src/app/coaching-screens.tsx';
import { fakeConsent } from '../fakes/consent.ts';
import { missingPart } from '../registry.tsx';
import { addModule } from '../registry.tsx';

const NoClientFood = missingPart('ClientFoodRoute');

addModule({
  connections: (routeId, params) => coachingScreen(routeId, params, () => createElement(NoClientFood)),
  data: () => ({ consent: fakeConsent() }),
});
