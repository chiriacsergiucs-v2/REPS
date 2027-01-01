// Decides on app open whether the first-run walkthrough is due (Task 480, PF-087): once per account, after the health
// consent, while `onboarding_seen_at` is unset. Its children (the other app-open sheets) wait for the answer and stay
// away for the launch that showed the walkthrough, so two sheets never stack. A failed read shows no walkthrough.
import { lazy, Suspense, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { DropOnError } from './DropOnError.tsx';
import { useHealthConsent } from './HealthConsent.tsx';
import { useServices } from './services.tsx';

export const OnboardingSheet = lazy(() =>
  import('./OnboardingSheet.tsx').then((m) => ({ default: m.OnboardingSheet })),
);

export function OnboardingGate({ children }: { children: ReactNode }): ReactElement | null {
  const { account, data } = useServices();
  const consent = useHealthConsent();
  const accountId = account?.id ?? null;
  const given = consent.view.status === 'given';
  const supported = data.identity.getOnboardingSeen !== undefined;
  const [checked, setChecked] = useState<{ accountId: string; due: boolean; open: boolean } | null>(null);

  useEffect(() => {
    if (!accountId || !given) return;
    let live = true;
    void data.identity.getOnboardingSeen?.().then((read) => {
      const due = read.ok && !read.value;
      if (live) setChecked({ accountId, due, open: due });
    });
    return () => {
      live = false;
    };
  }, [accountId, given, data]);

  if (!supported) return <>{children}</>;
  // The account question of a sign-in link comes first: no sheet of the current account over it.
  if (data.signInLink?.waiting()) return null;
  if (!accountId || checked?.accountId !== accountId) return null;
  if (!checked.due) return <>{children}</>;
  if (!checked.open) return null;
  // A walkthrough that cannot load was not shown: the other sheets go on, and it stays unseen for a later launch.
  return (
    <DropOnError onError={() => setChecked({ accountId, due: false, open: false })}>
      <Suspense fallback={null}>
        <OnboardingSheet onDone={() => setChecked({ accountId, due: true, open: false })} />
      </Suspense>
    </DropOnError>
  );
}
