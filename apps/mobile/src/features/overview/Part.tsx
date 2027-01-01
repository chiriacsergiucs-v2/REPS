// A headed card of the overview screens.
import { Card } from '@reps/ui-native';
import type { ReactNode } from 'react';

export function Part({ heading, action, children }: { heading: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card title={heading} action={action}>
      {children}
    </Card>
  );
}
