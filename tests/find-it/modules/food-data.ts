// Food's fake alone, for the screens that compose food without its routes.
import { fakeFood } from '../fakes/food.ts';
import { addModule } from '../registry.tsx';

addModule({ data: () => ({ food: fakeFood() }) });
