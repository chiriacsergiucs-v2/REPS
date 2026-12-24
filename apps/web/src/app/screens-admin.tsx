// The admin dashboard route (RT-37 SCR-061, Task 694), in its own on-demand chunk (G-092): most accounts never open it.
// The guard asks the database (`identity_is_admin`); anyone else sees SCR-003, and every write is refused by the
// database again (ADR-031, ADR-009).
import { useEffect, useState, type ReactElement } from 'react';
import { AdminScreen } from '../domains/identity/index.ts';
import { WithBack } from './BackButton.tsx';
import { PATHS } from './routes.ts';
import { NotFound } from './NotFound.tsx';
import { useServices } from './services.tsx';

export function AdminRoute(): ReactElement | null {
  const { account, data } = useServices();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void data.identity.isAdmin().then((answer) => {
      if (live) setAllowed(answer.ok && answer.value);
    });
    return () => {
      live = false;
    };
  }, [data]);
  if (allowed === null) return null;
  if (!allowed || !account) return <NotFound />;
  return (
    <WithBack parent={PATHS.account}>
      <AdminScreen identity={data.identity} accountId={account.id} />
    </WithBack>
  );
}
