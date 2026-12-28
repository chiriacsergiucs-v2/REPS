// The macro lines and their breakdown (Tasks 77, 82) in their own chunk: the journal and the food day load them after
// the day, so the start bundle stays within its budget (QG-18, D-481). Until the chunk arrives the section shows nothing
// extra, as while the macros themselves load.
import { lazySection } from '../../../ui-kit/index.ts';

export const MacroTotals = lazySection(() => import('./MacroTotals.tsx').then((m) => m.MacroTotals));
