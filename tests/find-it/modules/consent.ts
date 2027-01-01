// Consent's screens, fake and session hooks.
import { consentScreen } from '../../../apps/web/src/app/consent-screens.tsx';
import { consentSession } from '../../../apps/web/src/app/session-consent.ts';
import { fakeConsent } from '../fakes/consent.ts';
import { addModule } from '../registry.tsx';

addModule({ connections: consentScreen, data: () => ({ consent: fakeConsent() }), hooks: [consentSession] });
