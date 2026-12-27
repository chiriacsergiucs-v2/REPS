// The screen's one h1 (the Reps design-system artifact). It takes focus after a route change (§11) and names the
// document.
import type { ReactElement } from 'react';
import { useDocumentTitle } from './useDocumentTitle.ts';

export function ScreenTitle({ children }: { children: string }): ReactElement {
  useDocumentTitle(children);
  return (
    <h1 tabIndex={-1} className="screen__title">
      {children}
    </h1>
  );
}
