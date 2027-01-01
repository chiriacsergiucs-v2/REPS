// SCR-063 weekly summary, a screen composed from more than one domain.
import './food-data.ts';
import './strength-data.ts';
import { WeeklySummary } from '../../../apps/web/src/app/routes/WeeklySummary.tsx';
import { addModule } from '../registry.tsx';

addModule({ parts: { WeeklyRoute: WeeklySummary } });
