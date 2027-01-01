// SCR-117 Progress Hub, a screen composed from more than one domain.
import './food-data.ts';
import './strength-data.ts';
import { ProgressHub } from '../../../apps/web/src/app/routes/ProgressHub.tsx';
import { addModule } from '../registry.tsx';

addModule({ parts: { ProgressRoute: ProgressHub } });
