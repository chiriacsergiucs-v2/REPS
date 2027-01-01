// Food's screens, fake and session hooks.
import { FoodRoute } from '../../../apps/web/src/app/screens-food.tsx';
import { foodSession } from '../../../apps/web/src/app/session-food.ts';
import { fakeFood } from '../fakes/food.ts';
import { addModule } from '../registry.tsx';

addModule({ parts: { FoodRoute }, data: () => ({ food: fakeFood() }), hooks: [foodSession] });
