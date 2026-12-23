// One read of a dashboard widget (F-098, AC-F098-06; web: app/dashboard/loaded.tsx): loading, then the value or an error
// with "Încearcă din nou"; the other widgets stay usable. It reads again when the screen comes back (useLoad).
import type { Result } from '@reps/shared/result';
import type { ReactNode } from 'react';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';

export function Loaded<T>({
  id,
  read,
  children,
}: {
  /** What the read answers for (account, date, client): another value never shows the previous answer. */
  id: string;
  read: () => Promise<Result<T, { kind: string }>>;
  children: (value: T) => ReactNode;
}) {
  const [load, reload] = useLoad(read, { key: id });
  if (load.status === 'loading') return <LoadingLine quiet />;
  if (load.status === 'error') return <RetryBlock onRetry={reload} error={load.error} />;
  return <>{children(load.value)}</>;
}

/** The parts of a read's `id`, joined. */
export const readId = (...parts: ReadonlyArray<string | number | null>): string => parts.join('|');
