// The trainer home's widget views (SCR-069, F-098, Tasks 761 and 762): each trainer_home type of `specs-trainer.ts` with its
// title and its content. The content loads, empties and fails on its own (AC-F098-06). A pinned-client widget holds only
// the relationship id; its chooser lists the clients that share what it reads. A disabled feature has no view and no
// spec, so its code stays out of the build (T-201).
import type { ReactElement } from 'react';
import { MyClientsWidget } from '../../domains/consent/index.ts';
import { t } from '@reps/i18n';
import { tWidgets, type WidgetsKey } from '../../../../../packages/i18n/src/ro-widgets.ts';
import type { WidgetRegistry, WidgetSpec } from '@reps/shared/dashboard';
import { clientPath } from '../ClientPage.tsx';
import { href } from '../router.tsx';
import { useServices } from '../services.tsx';
import type { WidgetView, WidgetViews } from './DashboardGrid.tsx';
import {
  CLIENT_FOOD_TODAY,
  CLIENT_GOAL,
  CLIENT_LAST_SESSION,
  CLIENT_PREP_NOTE,
  MY_CLIENTS,
  PENDING_INVITATIONS,
  PINNED_CLIENT,
  WEEKLY_TAGS,
} from './specs-trainer.ts';
import {
  ClientChooser,
  ClientFoodToday,
  ClientGoal,
  ClientLastSession,
  ClientPrepNote,
  PendingInvitations,
  PinnedClient,
  WeeklyTags,
} from './widgets-trainer.tsx';

function MyClients(): ReactElement {
  const { data } = useServices();
  return (
    <MyClientsWidget
      data={data.consent}
      hrefs={{ invite: href('/conexiuni/invita'), client: __FEATURE_F_090__ ? (id) => href(clientPath(id)) : null }}
    />
  );
}

type Entry = { spec: WidgetSpec; title: () => string; view: Pick<WidgetView, 'render' | 'configure'> };

const chooser = (spec: WidgetSpec): NonNullable<WidgetView['configure']> => {
  const category = spec.pinned?.category ?? null;
  return (onPick) => <ClientChooser category={category} onPick={(relationshipId) => onPick({ relationshipId })} />;
};
const pinnedTitle = (key: WidgetsKey) => () => tWidgets(key);
const relationshipOf = (placement: { config: Readonly<Record<string, string>> }) => placement.config.relationshipId;

const ENTRIES: readonly Entry[] = [
  ...(__FEATURE_F_090__
    ? [{ spec: MY_CLIENTS, title: () => t('conn.myClients'), view: { render: () => <MyClients /> } }]
    : []),
  ...(__FEATURE_F_067__
    ? [
        {
          spec: PENDING_INVITATIONS,
          title: pinnedTitle('trainerWidgets.pending.title'),
          view: { render: () => <PendingInvitations /> },
        },
      ]
    : []),
  ...(__FEATURE_F_090__
    ? [
        { spec: WEEKLY_TAGS, title: pinnedTitle('trainerWidgets.tags.title'), view: { render: () => <WeeklyTags /> } },
        {
          spec: PINNED_CLIENT,
          title: pinnedTitle('trainerWidgets.pinned.title'),
          view: {
            render: (p: { config: Readonly<Record<string, string>> }) => (
              <PinnedClient relationshipId={relationshipOf(p)} />
            ),
            configure: chooser(PINNED_CLIENT),
          },
        },
        {
          spec: CLIENT_LAST_SESSION,
          title: pinnedTitle('trainerWidgets.session.title'),
          view: {
            render: (p: { config: Readonly<Record<string, string>> }) => (
              <ClientLastSession relationshipId={relationshipOf(p)} />
            ),
            configure: chooser(CLIENT_LAST_SESSION),
          },
        },
      ]
    : []),
  ...(__FEATURE_F_090__ && __FEATURE_F_017__
    ? [
        {
          spec: CLIENT_FOOD_TODAY,
          title: pinnedTitle('trainerWidgets.food.title'),
          view: {
            render: (p: { config: Readonly<Record<string, string>> }) => (
              <ClientFoodToday relationshipId={relationshipOf(p)} />
            ),
            configure: chooser(CLIENT_FOOD_TODAY),
          },
        },
      ]
    : []),
  ...(__FEATURE_F_090__ && __FEATURE_F_068__
    ? [
        {
          spec: CLIENT_PREP_NOTE,
          title: pinnedTitle('trainerWidgets.prep.title'),
          view: {
            render: (p: { config: Readonly<Record<string, string>> }) => (
              <ClientPrepNote relationshipId={relationshipOf(p)} />
            ),
            configure: chooser(CLIENT_PREP_NOTE),
          },
        },
      ]
    : []),
  ...(__FEATURE_F_090__ && __FEATURE_F_093__
    ? [
        {
          spec: CLIENT_GOAL,
          title: pinnedTitle('trainerWidgets.goal.title'),
          view: {
            render: (p: { config: Readonly<Record<string, string>> }) => (
              <ClientGoal relationshipId={relationshipOf(p)} />
            ),
            configure: chooser(CLIENT_GOAL),
          },
        },
      ]
    : []),
];

/** The trainer-home registry of this build: the types whose feature is enabled, in catalogue order. */
export const TRAINER_HOME_REGISTRY: WidgetRegistry = ENTRIES.map((e) => e.spec);

/** Each trainer-home type's title, also for a widget whose feature is not in this build (the dropped message). */
export function trainerHomeTitle(type: string): string {
  // A type this build does not know has no title here; its id is never shown (QG-07).
  return ENTRIES.find((e) => e.spec.type === type)?.title() ?? t('dashboard.unknownWidget');
}

export const TRAINER_HOME_VIEWS: WidgetViews = Object.fromEntries(
  ENTRIES.map((e) => [e.spec.type, { title: e.title, ...e.view }]),
);

/** The features this build enables among the trainer-home types (reconcile drops the others, AC-F098-05). */
export const TRAINER_HOME_ENABLED: ReadonlySet<string> = new Set(ENTRIES.map((e) => e.spec.feature));
