// SCR-065 history, a screen composed from more than one domain.
import './food-data.ts';
import './strength-data.ts';
import { History } from '../../../apps/web/src/app/routes/History.tsx';
import { addModule } from '../registry.tsx';

addModule({ parts: { HistoryRoute: History } });
