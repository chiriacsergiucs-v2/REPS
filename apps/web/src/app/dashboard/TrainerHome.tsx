// SCR-069 Trainer home (F-098, ADR-033, Task 761): the trainer's own customizable overview at `/conexiuni/panou`, apart
// from the client home of the same account. One `h1`, then the shared host on the `trainer_home` surface. It composes
// existing trainer reads and adds no data path; a trainer with no client sees the layout with the empty My clients
// widget and no client read is made (UI-D01).
import type { ReactElement } from 'react';
import { tWidgets } from '../../../../../packages/i18n/src/ro-widgets.ts';
import { ScreenTitle } from '../ScreenTitle.tsx';
import { useServices } from '../services.tsx';
import { DashboardHost } from './DashboardHost.tsx';
import { TRAINER_HOME_ENABLED, TRAINER_HOME_REGISTRY, TRAINER_HOME_VIEWS, trainerHomeTitle } from './trainer-home.tsx';

export function TrainerHome(): ReactElement | null {
  const { account } = useServices();
  if (!account) return null;
  return (
    <div className="screen">
      <ScreenTitle>{tWidgets('trainerHome.title')}</ScreenTitle>
      <DashboardHost
        key={account.id}
        surface="trainer_home"
        accountId={account.id}
        registry={TRAINER_HOME_REGISTRY}
        views={TRAINER_HOME_VIEWS}
        enabled={TRAINER_HOME_ENABLED}
        titleOf={trainerHomeTitle}
        empty={tWidgets('trainerHome.empty')}
      />
    </div>
  );
}
