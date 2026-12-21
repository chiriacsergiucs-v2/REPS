// The content of the trainer-home widgets (SCR-069, F-098, ADR-033, Task 762; spec 5.5.1). Each uses the existing trainer
// read the spec names for it; the database decides every read (`can_read`, ADR-009), and a pinned widget holds only the
// relationship id (AC-F098-12). The client's own name is read from the connection, never stored in the layout. No widget
// shows a total, an average or a count over a client's entries (AC-F003-04). Loads, empties and fails on its own with a
// retry (AC-F098-06). Part of the coaching route chunk, so the start bundle does not carry it (D-481).
import type { ReactElement, ReactNode } from 'react';
import { formatDecimal, t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { err, ok } from '@reps/shared/result';
import type { PinnedCategory } from '@reps/shared/dashboard';
import type { Uuid } from '@reps/shared/ids';
import { civilDateAt, deviceZone } from '@reps/shared/time';
import { ClientsList, coachingWeekTags } from '../../domains/coaching/index.ts';
import type { Connection } from '../../domains/consent/index.ts';
import { sessionExerciseNames } from '../../domains/strength/index.ts';
import { Button, EmptyState, ListRow } from '../../ui-kit/index.ts';
import { clientPath } from '../ClientPage.tsx';
import { href } from '../router.tsx';
import { useServices } from '../services.tsx';
import { clientLabel, dayText } from '../trainer-shared.ts';
import { mondayOf } from '../week.ts';
import { Loaded } from './loaded.tsx';

const link = (to: string, label: string) => (
  <a className="btn btn--secondary" href={to}>
    <span className="btn__label">{label}</span>
  </a>
);

/** F-067: how many invitations still wait (`listPendingInvitations`), linking to SCR-041. */
export function PendingInvitations(): ReactElement {
  const { data } = useServices();
  return (
    <Loaded read={() => data.consent.listPendingInvitations()}>
      {(pending) =>
        pending.length === 0 ? (
          <EmptyState text={tWidgets('trainerWidgets.pending.none')} />
        ) : (
          <ListRow to={href('/conexiuni/invitatii')} title={t('conn.pending', { n: String(pending.length) })} />
        )
      }
    </Loaded>
  );
}

/** F-090: the clients' weekly tags and the filter by tag (`listWeekTags` through Task 342's list). */
export function WeeklyTags(): ReactElement | null {
  const { data, account, now } = useServices();
  if (!account) return null;
  return (
    <Loaded read={() => data.consent.listMyConnections()}>
      {(all) => {
        const clients = all.filter((c) => c.myPosition === 'trainer');
        return clients.length === 0 ? (
          <EmptyState text={tWidgets('trainerWidgets.tags.empty')} />
        ) : (
          <ClientsList
            clients={clients}
            tags={coachingWeekTags}
            accountId={account.id}
            thisWeek={mondayOf(civilDateAt(now(), deviceZone()))}
          />
        );
      }}
    </Loaded>
  );
}

/** The pinned client's connection (`getConnection`, C-CO-12), read for its label and its client id only. */
function Pinned({
  relationshipId,
  children,
}: {
  relationshipId: string | undefined;
  children: (connection: Connection) => ReactNode;
}): ReactElement | null {
  const { data } = useServices();
  if (!relationshipId) return null;
  return (
    <Loaded
      key={relationshipId}
      read={async () => {
        const found = await data.consent.getConnection({ relationshipId: relationshipId as Uuid });
        if (!found.ok) return err(found.error);
        return found.value.myPosition === 'trainer' ? ok(found.value) : err({ kind: 'denied' } as const);
      }}
    >
      {children}
    </Loaded>
  );
}

/** F-090: a link to one pinned client's page (SCR-042). */
export function PinnedClient({ relationshipId }: { relationshipId: string | undefined }): ReactElement | null {
  return (
    <Pinned relationshipId={relationshipId}>
      {(c) => <ListRow to={href(clientPath(c.relationshipId))} title={clientLabel(c)} meta={c.clientEmail} />}
    </Pinned>
  );
}

/**
 * F-090: the date and the exercise names of the client's newest session (`listClientSessions` with limit 1, Task 782), no
 * counts (BR-025).
 */
export function ClientLastSession({ relationshipId }: { relationshipId: string | undefined }): ReactElement | null {
  const { data, now } = useServices();
  return (
    <Pinned relationshipId={relationshipId}>
      {(c) => (
        <Loaded read={() => data.strengthTrainer.listClientSessions(c.clientId, { limit: 1 })}>
          {(sessions) => {
            const newest = [...sessions].sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))[0];
            return newest ? (
              <ListRow
                to={href(`${clientPath(c.relationshipId)}/sesiune/${newest.id}`)}
                title={dayText(newest.sessionDate, civilDateAt(now(), deviceZone()))}
                meta={sessionExerciseNames(newest.sets)}
              />
            ) : (
              <EmptyState text={tWidgets('trainerWidgets.session.none')} />
            );
          }}
        </Loaded>
      )}
    </Pinned>
  );
}

/** F-090 and F-017: the client's entries of today by name (`getClientFoodDay`), never a total (AC-F003-04). */
export function ClientFoodToday({ relationshipId }: { relationshipId: string | undefined }): ReactElement | null {
  const { data, now } = useServices();
  return (
    <Pinned relationshipId={relationshipId}>
      {(c) => {
        const today = civilDateAt(now(), deviceZone());
        return (
          <Loaded read={() => data.foodTrainer.getClientFoodDay({ clientId: c.clientId, date: today })}>
            {(entries) =>
              entries.length === 0 ? (
                <EmptyState text={tWidgets('trainerWidgets.food.none')} />
              ) : (
                <>
                  <ul className="dashboard__available">
                    {entries.map((entry) => (
                      <li key={entry.id}>{entry.foodName ?? tWidgets('trainerWidgets.food.unnamed')}</li>
                    ))}
                  </ul>
                  {link(href(`${clientPath(c.relationshipId)}/mancare/${today}`), tWidgets('trainerWidgets.food.open'))}
                </>
              )
            }
          </Loaded>
        );
      }}
    </Pinned>
  );
}

/** F-068: the trainer's own preparation note of this pair (`getPreparationNote`, C-CH-11). */
export function ClientPrepNote({ relationshipId }: { relationshipId: string | undefined }): ReactElement | null {
  const { data } = useServices();
  return (
    <Pinned relationshipId={relationshipId}>
      {(c) => (
        <Loaded read={() => data.coaching.getPreparationNote({ relationshipId: c.relationshipId })}>
          {(note) =>
            note && !note.hidden ? <p>{note.body}</p> : <EmptyState text={tWidgets('trainerWidgets.prep.none')} />
          }
        </Loaded>
      )}
    </Pinned>
  );
}

/** F-093: the client's newest goal that has started (`getClientGoals`, C-FO-25), as its energy line. */
export function ClientGoal({ relationshipId }: { relationshipId: string | undefined }): ReactElement | null {
  const { data, now } = useServices();
  return (
    <Pinned relationshipId={relationshipId}>
      {(c) => (
        <Loaded read={() => data.foodTrainer.getClientGoals({ clientId: c.clientId })}>
          {(goals) => {
            const today = civilDateAt(now(), deviceZone());
            const current = [...goals]
              .filter((g) => g.effectiveFrom <= today)
              .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
            return current ? (
              <p>
                {tWidgets('trainerWidgets.goal.energy', {
                  value: formatDecimal(current.energy.value),
                  unit: t(`food.unit.${current.energy.unit}`),
                })}
              </p>
            ) : (
              <EmptyState text={tWidgets('trainerWidgets.goal.none')} />
            );
          }}
        </Loaded>
      )}
    </Pinned>
  );
}

/** The chooser of a pinned widget's "Configurează": the trainer's clients that share the category; one becomes the config. */
export function ClientChooser({
  category,
  onPick,
}: {
  category: PinnedCategory | null;
  onPick: (relationshipId: string) => void;
}): ReactElement {
  const { data } = useServices();
  return (
    <Loaded read={() => data.consent.listMyConnections()}>
      {(all) => {
        const clients = all.filter(
          (c) => c.myPosition === 'trainer' && (category === null || c.grants[category].state === 'shared'),
        );
        return clients.length === 0 ? (
          <EmptyState text={tWidgets('trainerWidgets.choose.none')} />
        ) : (
          <ul className="dashboard__available">
            {clients.map((c) => (
              <li key={c.relationshipId}>
                <Button variant="secondary" onPress={() => onPick(c.relationshipId)}>
                  {clientLabel(c)}
                </Button>
              </li>
            ))}
          </ul>
        );
      }}
    </Loaded>
  );
}
