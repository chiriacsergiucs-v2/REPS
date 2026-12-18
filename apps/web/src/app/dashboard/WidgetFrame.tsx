// CMP-214 WidgetFrame (components.md §3; F-098, ADR-033, Task 757): a `section` named by its title, with an error
// boundary of its own (CMP-006's, reused to keep the start bundle in its budget, D-481), so a widget that fails to
// render shows `k:error.generic` with "Încearcă din nou" and the other widgets stay usable (AC-F098-06). A widget whose
// read fails shows its own error and retry inside its content (SCR-010 States). The edit toolbar (Move up, Move down,
// Size, Configure, Remove) comes with edit mode (Task 758).
import { useId, type ReactElement, type ReactNode } from 'react';
import type { WidgetSize } from '@reps/shared/dashboard';
import { RouteErrorBoundary } from '../RouteErrorBoundary.tsx';

export function WidgetFrame({
  title,
  size,
  children,
}: {
  title: string;
  size: WidgetSize;
  children: ReactNode;
}): ReactElement {
  const id = useId();
  return (
    <section className={'widget widget--' + size} aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <RouteErrorBoundary resetKey={id} className="widget__error">
        {children}
      </RouteErrorBoundary>
    </section>
  );
}
