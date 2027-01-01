// Decides on app open whether the setup wizard is due (native counterpart of apps/web/src/app/OnboardingGate.tsx): once
// per account, after the health consent, while `onboarding_seen_at` is unset. A failed read shows no wizard.
import { useEffect, useState } from 'react';
import { useHealthConsent } from '../../session/health-consent.tsx';
import { useSession } from '../../session/session.tsx';
import { OnboardingSheet } from './OnboardingSheet.tsx';

export function OnboardingGate() {
  const { account, identity } = useSession();
  const consent = useHealthConsent();
  const accountId = account?.id ?? null;
  const given = consent.view.status === 'given';
  const [due, setDue] = useState<string | null>(null);

  useEffect(() => {
    if (!accountId || !given) return;
    let live = true;
    void identity.getOnboardingSeen?.().then((read) => {
      if (live && read.ok && !read.value) setDue(accountId);
    });
    return () => {
      live = false;
    };
  }, [accountId, given, identity]);

  if (!accountId || due !== accountId) return null;
  return <OnboardingSheet key={accountId} onDone={() => setDue(null)} />;
}
