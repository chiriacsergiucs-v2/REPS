// SCR-146 Today checklist, a screen composed from more than one domain.
import './food-data.ts';
import './strength-data.ts';
import { TodayChecklist } from '../../../apps/web/src/app/routes/TodayChecklist.tsx';
import { addModule } from '../registry.tsx';

addModule({ parts: { TodayRoute: TodayChecklist } });
