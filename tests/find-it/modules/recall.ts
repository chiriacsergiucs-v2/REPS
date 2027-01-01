// The periodic recall sheet (food and strength week views).
import './food-data.ts';
import './strength-data.ts';
import { RecallSheet } from '../../../apps/web/src/app/RecallSheet.tsx';
import { addModule } from '../registry.tsx';

addModule({ parts: { RecallSheet } });
