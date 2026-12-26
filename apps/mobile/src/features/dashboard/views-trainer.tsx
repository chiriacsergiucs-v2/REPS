// The weekly-tag and pinned-client widgets of the trainer home (F-098, ADR-033, Task 759; web:
// app/dashboard/widgets-trainer.tsx and the coaching ClientsList). Each uses the web's trainer read; the database decides
// every read (ADR-009), and a pinned widget holds only the relationship id (AC-F098-12). No widget shows a total, an
// average or a count over a client's entries (AC-F003-04).
import { coachingData, coachingWeekTags, type WeekTag } from '@reps/domain-coaching';
import { consentData, type Connection } from '@reps/domain-consent';
import { foodTrainerReads } from '@reps/domain-food';
import { sessionExerciseNames, strengthTrainerReads, weekStartOfDate } from '@reps/domain-strength';
import { formatCivilDate, formatDecimal, t } from '@reps/i18n';
import { tWidgets, type WidgetsKey } from '@reps/i18n/widgets';
import type { PinnedCategory, WidgetSpec } from '@reps/shared/dashboard';
import {
  CLIENT_FOOD_TODAY,
  CLIENT_GOAL,
  CLIENT_LAST_SESSION,
  CLIENT_PREP_NOTE,
  PINNED_CLIENT,
  WEEKLY_TAGS,
} from '@reps/shared/dashboard-specs-trainer';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, Button, ChoiceGroup, List, ListRow, StatusBanner, TextField, useTheme } from '@reps/ui-native';
import { confirmDiscard } from '../confirm-discard.ts';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { clientLabel, dayText, todayHere } from '../coaching/format.ts';
import { useJournalContext } from '../journal-context.ts';
import { clientFoodHref, clientHref, clientSessionHref } from '../routes.ts';
import type { NativeViews } from './Host.tsx';
import { Loaded, readId } from './Loaded.tsx';

function TagRow({
  client,
  current,
  weekStart,
  accountId,
  onChanged,
}: {
  client: Connection;
  current: WeekTag | undefined;
  weekStart: CivilDate;
  accountId: AccountId;
  onChanged: () => void;
}) {
  const theme = useTheme();
  const [draft, setDraft] = useState(current?.tag ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'empty' | 'denied' | 'failed' | null>(null);
  const id: Uuid = client.relationshipId;

  const run = async (clear: boolean) => {
    if (!clear && draft.trim() === '') return setProblem('empty');
    setBusy(true);
    setProblem(null);
    const key = pendingKey(accountId, clear ? 'coaching_clear_week_tag' : 'coaching_set_week_tag', id, weekStart);
    const answer = clear
      ? await runWithPending(key, { id, weekStart }, (operationId) =>
          coachingWeekTags.clearWeekTag({ relationshipId: id, weekStart }, { operationId, accountId }),
        )
      : await runWithPending(key, { id, weekStart, tag: draft.trim() }, (operationId) =>
          coachingWeekTags.setWeekTag({ relationshipId: id, weekStart, tag: draft.trim() }, { operationId, accountId }),
        );
    setBusy(false);
    if (answer.ok) return onChanged();
    setProblem(answer.error.kind === 'denied' ? 'denied' : 'failed');
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText>{clientLabel(client)}</AppText>
      <AppText color="muted">
        {current ? t('coaching.tags.current', { tag: current.tag }) : t('coaching.tags.none')}
      </AppText>
      <TextField
        label={t('coaching.tags.field', { client: clientLabel(client) })}
        value={draft}
        onChangeText={setDraft}
        {...(problem === 'empty' ? { errorText: t('coaching.tags.empty') } : {})}
      />
      {problem === 'denied' || problem === 'failed' ? (
        <StatusBanner
          tone="error"
          message={t(problem === 'denied' ? 'coaching.tags.denied' : 'coaching.tags.failed')}
        />
      ) : null}
      <Button
        variant="secondary"
        label={t('coaching.tags.save')}
        accessibilityLabel={t('a11y.itemAction', { action: t('coaching.tags.save'), item: clientLabel(client) })}
        disabled={busy}
        onPress={() => void run(false)}
      />
      {current ? (
        <Button
          variant="secondary"
          label={t('coaching.tags.clear')}
          accessibilityLabel={t('a11y.itemAction', { action: t('coaching.tags.clear'), item: clientLabel(client) })}
          disabled={busy}
          onPress={() => {
            // Clearing remounts the row: ask when the field holds a tag not saved yet.
            const typed = draft.trim();
            if (typed === '' || typed === current.tag) void run(true);
            else confirmDiscard(() => void run(true));
          }}
        />
      ) : null}
    </View>
  );
}

/** F-090: the clients' weekly tags and the filter by tag. */
function TagList({ clients, accountId }: { clients: Connection[]; accountId: AccountId }) {
  const theme = useTheme();
  const [weekStart, setWeekStart] = useState<CivilDate>(() => weekStartOfDate(todayHere()));
  const [filter, setFilter] = useState('');
  const [version, setVersion] = useState(0);
  const goTo = (week: CivilDate) => {
    setFilter('');
    setWeekStart(week);
  };
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <Button variant="secondary" label={t('coaching.tags.previous')} onPress={() => goTo(addDays(weekStart, -7))} />
      <Button variant="secondary" label={t('coaching.tags.next')} onPress={() => goTo(addDays(weekStart, 7))} />
      <AppText accessibilityLiveRegion="polite">
        {t('coaching.tags.week', {
          from: formatCivilDate(weekStart, 'dayMonth'),
          to: formatCivilDate(addDays(weekStart, 6), 'short'),
        })}
      </AppText>
      <Loaded id={readId(accountId, weekStart, version)} read={() => coachingWeekTags.listWeekTags(weekStart)}>
        {(tags) => {
          const byClient = new Map(tags.map((row) => [row.relationshipId as string, row]));
          const distinct = [...new Set(tags.map((row) => row.tag))].sort((a, b) => a.localeCompare(b));
          // A filter whose last tag was cleared counts as "all" instead of an empty list.
          const active = distinct.includes(filter) ? filter : '';
          const shown = active === '' ? clients : clients.filter((c) => byClient.get(c.relationshipId)?.tag === active);
          return (
            <View style={{ gap: theme.spacing.space4 }}>
              <ChoiceGroup
                legend={t('coaching.tags.filter')}
                value={active}
                options={[
                  { value: '', label: t('coaching.tags.all') },
                  ...distinct.map((tag) => ({ value: tag, label: tag })),
                ]}
                onChange={setFilter}
              />
              {shown.length === 0 ? <AppText>{t('coaching.tags.emptyFilter')}</AppText> : null}
              {shown.map((c) => (
                <TagRow
                  key={[c.relationshipId, weekStart, byClient.get(c.relationshipId)?.tag ?? ''].join('|')}
                  client={c}
                  current={byClient.get(c.relationshipId)}
                  weekStart={weekStart}
                  accountId={accountId}
                  onChanged={() => setVersion((n) => n + 1)}
                />
              ))}
            </View>
          );
        }}
      </Loaded>
    </View>
  );
}

function WeeklyTags() {
  const { accountId } = useJournalContext();
  if (!accountId) return null;
  return (
    <Loaded id={accountId} read={() => consentData.listMyConnections()}>
      {(all) => {
        const clients = all.filter((c) => c.myPosition === 'trainer');
        return clients.length === 0 ? (
          <AppText>{tWidgets('trainerWidgets.tags.empty')}</AppText>
        ) : (
          <TagList clients={clients} accountId={accountId} />
        );
      }}
    </Loaded>
  );
}

/** The pinned client's connection, read for its label and its client id only. */
function Pinned({
  relationshipId,
  children,
}: {
  relationshipId: string | undefined;
  children: (connection: Connection) => ReactNode;
}) {
  const { accountId } = useJournalContext();
  if (!relationshipId) return null;
  return (
    <Loaded
      id={readId(accountId, relationshipId)}
      read={async () => {
        const found = await consentData.getConnection({ relationshipId: relationshipId as Uuid });
        if (!found.ok) return err(found.error);
        return found.value.myPosition === 'trainer' ? ok(found.value) : err({ kind: 'denied' } as const);
      }}
    >
      {children}
    </Loaded>
  );
}

/** F-090: a row to one pinned client's page. */
function PinnedClient({ relationshipId }: { relationshipId: string | undefined }) {
  const router = useRouter();
  return (
    <Pinned relationshipId={relationshipId}>
      {(c) => (
        <List plain>
          <ListRow
            title={clientLabel(c)}
            subtitle={c.clientEmail}
            onPress={() => router.push(clientHref(c.relationshipId))}
          />
        </List>
      )}
    </Pinned>
  );
}

/** F-090: the date and the exercise names of the client's newest session, no counts (BR-025). */
function ClientLastSession({ relationshipId }: { relationshipId: string | undefined }) {
  const router = useRouter();
  return (
    <Pinned relationshipId={relationshipId}>
      {(c) => (
        <Loaded id={c.clientId} read={() => strengthTrainerReads.listClientSessions(c.clientId, { limit: 1 })}>
          {(sessions) => {
            const newest = [...sessions].sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))[0];
            return newest ? (
              <List plain>
                <ListRow
                  title={dayText(newest.sessionDate, todayHere())}
                  subtitle={sessionExerciseNames(newest.sets)}
                  onPress={() => router.push(clientSessionHref(c.relationshipId, newest.id))}
                />
              </List>
            ) : (
              <AppText>{tWidgets('trainerWidgets.session.none')}</AppText>
            );
          }}
        </Loaded>
      )}
    </Pinned>
  );
}

/** F-090 and F-017: the client's entries of today by name, never a total (AC-F003-04). */
function ClientFoodToday({ relationshipId }: { relationshipId: string | undefined }) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <Pinned relationshipId={relationshipId}>
      {(c) => {
        const today = todayHere();
        return (
          <Loaded
            id={readId(c.clientId, today)}
            read={() => foodTrainerReads.getClientFoodDay({ clientId: c.clientId, date: today })}
          >
            {(entries) =>
              entries.length === 0 ? (
                <AppText>{tWidgets('trainerWidgets.food.none')}</AppText>
              ) : (
                <View style={{ gap: theme.spacing.space2 }}>
                  {entries.map((entry) => (
                    <AppText key={entry.id}>{entry.foodName ?? tWidgets('trainerWidgets.food.unnamed')}</AppText>
                  ))}
                  <Button
                    variant="secondary"
                    label={tWidgets('trainerWidgets.food.open')}
                    onPress={() => router.push(clientFoodHref(c.relationshipId))}
                  />
                </View>
              )
            }
          </Loaded>
        );
      }}
    </Pinned>
  );
}

/** F-068: the trainer's own preparation note of this pair. */
function ClientPrepNote({ relationshipId }: { relationshipId: string | undefined }) {
  return (
    <Pinned relationshipId={relationshipId}>
      {(c) => (
        <Loaded
          id={c.relationshipId}
          read={() => coachingData.getPreparationNote({ relationshipId: c.relationshipId })}
        >
          {(note) => <AppText>{note && !note.hidden ? note.body : tWidgets('trainerWidgets.prep.none')}</AppText>}
        </Loaded>
      )}
    </Pinned>
  );
}

/** F-093: the client's newest goal that has started, as its energy line. */
function ClientGoal({ relationshipId }: { relationshipId: string | undefined }) {
  return (
    <Pinned relationshipId={relationshipId}>
      {(c) => (
        <Loaded id={c.clientId} read={() => foodTrainerReads.getClientGoals({ clientId: c.clientId })}>
          {(goals) => {
            const today = todayHere();
            const current = [...goals]
              .filter((g) => g.effectiveFrom <= today)
              .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
            return (
              <AppText>
                {current
                  ? tWidgets('trainerWidgets.goal.energy', {
                      value: formatDecimal(current.energy.value),
                      unit: t(`food.unit.${current.energy.unit}`),
                    })
                  : tWidgets('trainerWidgets.goal.none')}
              </AppText>
            );
          }}
        </Loaded>
      )}
    </Pinned>
  );
}

/** The chooser of a pinned widget's "Configurează": the trainer's clients that share the category; one becomes the config. */
function ClientChooser({
  category,
  onPick,
}: {
  category: PinnedCategory | null;
  onPick: (relationshipId: string) => void;
}) {
  const theme = useTheme();
  const { accountId } = useJournalContext();
  return (
    <Loaded id={readId(accountId, category)} read={() => consentData.listMyConnections()}>
      {(all) => {
        const clients = all.filter(
          (c) => c.myPosition === 'trainer' && (category === null || c.grants[category].state === 'shared'),
        );
        return clients.length === 0 ? (
          <AppText>{tWidgets('trainerWidgets.choose.none')}</AppText>
        ) : (
          <View style={{ gap: theme.spacing.space2 }}>
            {clients.map((c) => (
              <Button
                key={c.relationshipId}
                variant="secondary"
                label={clientLabel(c)}
                onPress={() => onPick(c.relationshipId)}
              />
            ))}
          </View>
        );
      }}
    </Loaded>
  );
}

const pinnedView = (
  spec: WidgetSpec,
  title: WidgetsKey,
  content: (relationshipId: string | undefined) => ReactNode,
): NativeViews => ({
  [spec.type]: {
    title: () => tWidgets(title),
    render: (placement) => content(placement.config.relationshipId),
    configure: (onPick) => (
      <ClientChooser category={spec.pinned?.category ?? null} onPick={(relationshipId) => onPick({ relationshipId })} />
    ),
  },
});

export const TRAINER_MORE_VIEWS: NativeViews = {
  [WEEKLY_TAGS.type]: { title: () => tWidgets('trainerWidgets.tags.title'), render: () => <WeeklyTags /> },
  ...pinnedView(PINNED_CLIENT, 'trainerWidgets.pinned.title', (id) => <PinnedClient relationshipId={id} />),
  ...pinnedView(CLIENT_LAST_SESSION, 'trainerWidgets.session.title', (id) => <ClientLastSession relationshipId={id} />),
  ...pinnedView(CLIENT_FOOD_TODAY, 'trainerWidgets.food.title', (id) => <ClientFoodToday relationshipId={id} />),
  ...pinnedView(CLIENT_PREP_NOTE, 'trainerWidgets.prep.title', (id) => <ClientPrepNote relationshipId={id} />),
  ...pinnedView(CLIENT_GOAL, 'trainerWidgets.goal.title', (id) => <ClientGoal relationshipId={id} />),
};
