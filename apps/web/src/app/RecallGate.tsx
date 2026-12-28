// Decides on app open whether the recall sheet is due (Task 222, F-121, owner decision G9): reads the account's
// dismissal state (C-ID-15) once per account after the health consent is given, and mounts the sheet, loaded on
// demand, only when the sheet is due on the account's civil date (`recallDue`). A failed read shows nothing.
import { lazy, Suspense, useEffect, useState, type ReactElement } from 'react';
import { civilDateAt, deviceZone } from '@reps/shared/time';
import { recallDue } from '../domains/identity/index.ts';
import { DropOnError } from './DropOnError.tsx';
import { useHealthConsent } from './HealthConsent.tsx';
import { useServices } from './services.tsx';

const RecallSheet = lazy(() => import('./RecallSheet.tsx').then((m) => ({ default: m.RecallSheet })));

export function RecallGate(): ReactElement | null {
  const { account, now, data } = useServices();
  const consent = useHealthConsent();
  const accountId = account?.id ?? null;
  const given = consent.view.status === 'given';
  const [checked, setChecked] = useState<{ accountId: string; due: boolean } | null>(null);

  useEffect(() => {
    if (!accountId || !given) return;
    let live = true;
    void data.identity.getRecallState().then((read) => {
      if (!live) return;
      const today = civilDateAt(now(), data.zone ?? deviceZone());
      setChecked({ accountId, due: read.ok && recallDue(read.value, today) });
    });
    return () => {
      live = false;
    };
  }, [accountId, given, data, now]);

  // The account question of a sign-in link comes first: no sheet of the current account over it.
  if (data.signInLink?.waiting()) return null;
  if (!accountId || checked?.accountId !== accountId || !checked.due) return null;
  return (
    <DropOnError onError={() => setChecked({ accountId, due: false })}>
      <Suspense fallback={null}>
        <RecallSheet onDone={() => setChecked({ accountId, due: false })} />
      </Suspense>
    </DropOnError>
  );
}
