// Asks before a sign-in link changes the account on this device (ADR-007 R-04, C-ID-21, owner decision 2026-12-23),
// or signs in a device that did not ask for it (ADR-050): once the device's session is restored, a waiting link opens
// the question; nothing changes until the user chooses the link's account. The dialog loads on demand, so the start chunk carries only this check.
import { lazy, Suspense, useState, type ReactElement } from 'react';
import { DropOnError } from './DropOnError.tsx';
import { useServices } from './services.tsx';

const LinkAccountDialog = lazy(() => import('./LinkAccountDialog.tsx').then((m) => ({ default: m.LinkAccountDialog })));

export function LinkAccountGate(): ReactElement | null {
  const { restoring, account, data } = useServices();
  const [question, setQuestion] = useState<{ email: string; current: string | null } | null>(null);
  const [checked, setChecked] = useState(false);
  if (!restoring && !checked) {
    setChecked(true);
    const link = data.signInLink?.waiting();
    if (link) setQuestion({ email: link.email, current: account?.email ?? null });
  }
  if (!question || !data.signInLink) return null;
  // A failed chunk load drops the link and keeps the account in use.
  return (
    <DropOnError onError={data.signInLink.decline}>
      <Suspense fallback={null}>
        <LinkAccountDialog {...question} link={data.signInLink} />
      </Suspense>
    </DropOnError>
  );
}
