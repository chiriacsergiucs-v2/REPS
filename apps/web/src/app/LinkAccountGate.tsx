// Asks before a sign-in link changes the account on this device (ADR-007 R-04, C-ID-21, owner decision 2026-12-23),
// or signs in a device that did not ask for it (ADR-050): once the device's session is restored, a waiting link opens
// the question; nothing changes until the user chooses the link's account. The dialog loads on demand, so the start chunk carries only this check.
import { Component, lazy, Suspense, useState, type ReactElement, type ReactNode } from 'react';
import { useServices } from './services.tsx';

const LinkAccountDialog = lazy(() => import('./LinkAccountDialog.tsx').then((m) => ({ default: m.LinkAccountDialog })));

/** A failed chunk load drops the link and keeps the account in use; without this it would blank the app. */
class DropOnError extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(): void {
    this.props.onError();
  }
  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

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
  return (
    <DropOnError onError={data.signInLink.decline}>
      <Suspense fallback={null}>
        <LinkAccountDialog {...question} link={data.signInLink} />
      </Suspense>
    </DropOnError>
  );
}
