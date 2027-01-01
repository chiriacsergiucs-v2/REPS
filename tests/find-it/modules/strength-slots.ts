// The strength screens as production shows them, with the dashboard widgets and the coaching section.
import './strength.ts';
import './coaching-data.ts';
import { StrengthRoute } from '../../../apps/web/src/app/screens-strength.tsx';
import { addModule } from '../registry.tsx';

addModule({ parts: { StrengthRoute } });
