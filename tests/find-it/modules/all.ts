// The whole app as production composes it, with every domain's fake and session hooks: for the tests that cross domains
// (shell, home dashboard, journeys).
import './food-data.ts';
import './consent.ts';
// strength.ts is partial; imported here first so that a test importing it later cannot override production's screens.
import './strength.ts';
import './transfer.ts';
import './coaching-data.ts';
import { productionParts } from '../../../apps/web/src/app/production.tsx';
import { defaultServices } from '../../../apps/web/src/app/production-services.ts';
import { addModule } from '../registry.tsx';

addModule({ parts: productionParts, hooks: defaultServices.hooks ?? [] });
