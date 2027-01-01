// Strength's fake alone, for the screens that compose strength without its routes.
import './coaching-data.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { addModule } from '../registry.tsx';

addModule({ data: () => ({ strength: fakeStrength() }) });
