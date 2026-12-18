// "Înapoi" on the privacy notice and About (open signed in and signed out): back to where the person came from, else the
// account screen when signed in or the welcome screen when signed out (the web's parent, apps/web App.tsx LegalRoute).
import { useRouter } from 'expo-router';
import { useSession } from '../../session/session.tsx';

export function useLegalBack(): () => void {
  const router = useRouter();
  const { account } = useSession();
  return () => (router.canGoBack() ? router.back() : router.replace(account ? '/account' : '/'));
}
