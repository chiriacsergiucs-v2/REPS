// CMP-214 WidgetFrame (components.md §3; F-098, ADR-033, Task 757): a `section` named by its title, with an error
// boundary of its own (CMP-006's, reused to keep the start bundle in its budget, D-481), so a widget that fails to
// render shows `k:error.generic` with "Încearcă din nou" and the other widgets stay usable (AC-F098-06). A widget whose
// read fails shows its own error and retry inside its content (SCR-010 States). In edit mode the toolbar (Move up, Move
// down, Size, Remove; Task 758) sits under the title.
import { useId, type ReactElement, type ReactNode } from 'react';
import type { WidgetSize } from '@reps/shared/dashboard';
import { RouteErrorBoundary } from '../RouteErrorBoundary.tsx';
import { WidgetName } from '../../ui-kit/index.ts';

export function WidgetFrame({
  title,
  type,
  size,
  toolbar = null,
  children,
}: {
  title: string;
  type?: string;
  size: WidgetSize;
  toolbar?: ReactNode;
  children: ReactNode;
}): ReactElement {
  const id = useId();
  return (
    <section className={'widget widget--' + size} data-widget={type} aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {toolbar}
      <WidgetName value={title}>
        <RouteErrorBoundary resetKey={id} className="widget__error">
          {children}
        </RouteErrorBoundary>
      </WidgetName>
    </section>
  );
}
