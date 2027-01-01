// Consent's screens, fake and session hooks.
import './consent-data.ts';
import { consentScreen } from '../../../apps/web/src/app/consent-screens.tsx';
import { consentSession } from '../../../apps/web/src/app/session-consent.ts';
import { addModule } from '../registry.tsx';

addModule({ connections: consentScreen, hooks: [consentSession] });
