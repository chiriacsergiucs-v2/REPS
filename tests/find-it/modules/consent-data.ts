// Consent's fake alone, for the screens that read shares without consent's routes (SCR-010's trainer-access line).
import { fakeConsent } from '../fakes/consent.ts';
import { addModule } from '../registry.tsx';

addModule({ data: () => ({ consent: fakeConsent() }) });
