// "/" (ADR-032, Task 705). Signed out: the welcome screen (Task 1076), with the way in and, before an account exists, the
// privacy notice (Legal 4, Task 721). Signed in: the journal tab, or the invitation a link brought while signed out, until
// that screen has been left; the route is outside the guards, so "/" resolves in both states.
import { Redirect } from 'expo-router';
import { landingPending } from '../src/features/consent/held.ts';
import { WelcomeScreen } from '../src/features/identity/WelcomeScreen.tsx';
import { useSession } from '../src/session/session.tsx';

export default function Index() {
  const { account } = useSession();
  return account ? <Redirect href={landingPending() ? '/invitation' : '/journal'} /> : <WelcomeScreen />;
}
