// SCR-010, the journal, with its banner slot: the client home draws food's and strength's widgets, so their fakes come
// with it.
import './consent-data.ts';
import './food-data.ts';
import './strength-data.ts';
import { lazySection } from '../../../apps/web/src/ui-kit/index.ts';
import { JournalBanner } from '../../../apps/web/src/app/journal-banner.tsx';
import { JournalToday } from '../../../apps/web/src/app/routes/JournalToday.tsx';
import { addModule } from '../registry.tsx';

const QuestionnairePrompt = lazySection(() =>
  import('../../../apps/web/src/app/QuestionnairePrompt.tsx').then((m) => m.QuestionnairePrompt),
);

addModule({ parts: { JournalRoute: JournalToday, journalBanners: [JournalBanner, QuestionnairePrompt] } });
