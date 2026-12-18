// The trainer home's widget views (SCR-069, F-098, Task 761): each trainer_home type of `specs.ts` with its title and its
// content. The content loads, empties and fails on its own (AC-F098-06). Task 762 adds the other trainer widgets. A
// disabled feature has no view and no spec, so its code stays out of the build (T-201).
import type { ReactElement } from 'react';
import { MyClientsWidget } from '../../domains/consent/index.ts';
import { t } from '@reps/i18n';
import type { WidgetRegistry } from '@reps/shared/dashboard';
import { clientPath } from '../ClientPage.tsx';
import { href } from '../router.tsx';
import { useServices } from '../services.tsx';
import type { WidgetViews } from './DashboardGrid.tsx';
import { MY_CLIENTS } from './specs-trainer.ts';

function MyClients(): ReactElement {
  const { data } = useServices();
  return (
    <MyClientsWidget
      data={data.consent}
      hrefs={{ invite: href('/conexiuni/invita'), client: __FEATURE_F_090__ ? (id) => href(clientPath(id)) : null }}
    />
  );
}

/** The trainer-home registry of this build: the types whose feature is enabled, in default order. */
export const TRAINER_HOME_REGISTRY: WidgetRegistry = [...(__FEATURE_F_090__ ? [MY_CLIENTS] : [])];

const TITLES = { [MY_CLIENTS.type]: 'conn.myClients' } as const;

/** Each trainer-home type's title, also for a widget whose feature is not in this build (the dropped message). */
export function trainerHomeTitle(type: string): string {
  const key = TITLES[type as keyof typeof TITLES];
  // A type this build does not know has no title here; its id is never shown (QG-07).
  return key ? t(key) : t('dashboard.unknownWidget');
}

export const TRAINER_HOME_VIEWS: WidgetViews = {
  ...(__FEATURE_F_090__
    ? { [MY_CLIENTS.type]: { title: () => t('conn.myClients'), render: () => <MyClients /> } }
    : {}),
};

/** The features this build enables among the trainer-home types (reconcile drops the others, AC-F098-05). */
export const TRAINER_HOME_ENABLED: ReadonlySet<string> = new Set([...(__FEATURE_F_090__ ? ['F-090'] : [])]);
