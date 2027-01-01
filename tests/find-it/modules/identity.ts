// Identity's screens: sign-in, account, consent, settings, admin and the sign-in link question.
import { LinkAccountDialog } from '../../../apps/web/src/app/LinkAccountDialog.tsx';
import { AccountRoute, ConsentRoute, SignInRoute } from '../../../apps/web/src/app/screens-account.tsx';
import { AdminRoute } from '../../../apps/web/src/app/screens-admin.tsx';
import { SettingsRoute } from '../../../apps/web/src/app/screens-settings.tsx';
import { addModule } from '../registry.tsx';

addModule({ parts: { SignInRoute, AccountRoute, ConsentRoute, AdminRoute, SettingsRoute, LinkAccountDialog } });
