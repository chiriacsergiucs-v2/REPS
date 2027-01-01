// The whole app as production composes it, with every domain's fake and session hooks: for the tests that cross domains
// (shell, home dashboard, journeys).
import './food-data.ts';
import './consent.ts';
import './strength-data.ts';
import './transfer.ts';
import './coaching-data.ts';
import { productionParts } from '../../../apps/web/src/app/production.tsx';
import { foodSession } from '../../../apps/web/src/app/session-food.ts';
import { addModule } from '../registry.tsx';

addModule({ parts: productionParts, hooks: [foodSession] });
