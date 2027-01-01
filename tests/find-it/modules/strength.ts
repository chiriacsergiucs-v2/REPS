// Strength's screens and fake. What other domains show on them (the dashboard's training widgets on SCR-020, the
// coaching section on SCR-022) is left out here on purpose: `strength-slots.ts` gives it to the tests that cover it.
import './coaching-data.ts';
import { createElement } from 'react';
import type { RouteProps } from '../../../apps/web/src/app/parts.tsx';
import { StrengthScreens } from '../../../apps/web/src/app/strength-screens.tsx';
import { fakeStrength } from '../fakes/strength.ts';
import { addModule } from '../registry.tsx';

addModule({
  parts: { StrengthRoute: (props: RouteProps) => createElement(StrengthScreens, props) },
  data: () => ({ strength: fakeStrength() }),
});
