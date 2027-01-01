// The adapters only the setup wizard uses (`@reps/app-core`). Their type stands apart from the wizard's code, so that
// `services.tsx` does not import it (EN-6: no import cycle).
export type { SetupClients } from '@reps/app-core/onboarding-presets';
