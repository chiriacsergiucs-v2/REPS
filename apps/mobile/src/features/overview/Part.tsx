// A headed block of the overview screens.
import type { ReactNode } from 'react';
import { Section } from '../ui.tsx';

export function Part({ heading, children }: { heading: string; children: ReactNode }) {
  return <Section title={heading}>{children}</Section>;
}
