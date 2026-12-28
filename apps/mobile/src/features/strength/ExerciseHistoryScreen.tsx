// The native exercise history (F-055 Estimated one-rep max, F-096 Personal records, F-097 Exercise progress; web: SCR-060):
// the athlete's own confirmed sets of one exercise, newest session first, each with its estimated one-rep max labelled with
// the model and its version; the records of the exercise (heaviest load, best volume of a session, best estimate) and the
// progress, one point per session at the heaviest set. Everything is computed on read from `listExerciseSessions` (Task 782:
// only the sessions that hold the exercise, with its sets, not the whole history) by the domain's own
// `estimateForSet`, `exerciseRecords` and `exerciseProgress`; nothing is stored, the raw set is shown unchanged and a record
// or estimate that does not exist is not shown, never as zero. Owner-only: a trainer never reaches this screen (BR-025,
// D-500). The progress is a list of its points, not a drawn graph: a chart needs a vector-drawing package the app does not
// have (Task 746 evidence); the web's table of the same points is the text alternative of its graph.
import { formatDecimal, t } from '@reps/i18n';
import {
  exerciseRows,
  convertLoadForDisplay,
  EPLEY_MODEL,
  estimateForSet,
  exerciseProgress,
  exerciseRecords,
  strengthData,
  type ExerciseRecords,
  type LoadUnit,
  type OneRepMaxEstimate,
  type ProgressPoint,
  type WorkoutSession,
} from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, BackControl, Button, ListRow, Screen, useTheme } from '@reps/ui-native';
import { useMemo } from 'react';
import { FlatList, View } from 'react-native';
import { tReassign } from '@reps/i18n/reassign';
import { router } from 'expo-router';
import { useJournalContext } from '../journal-context.ts';
import { FEATURE_F_007, FEATURE_F_050, FEATURE_F_054 } from '../feature-constants.ts';
import { reassignHref, strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { CatalogAbout } from './ExerciseCatalogDetail.tsx';
import { effortText, setSummary, shortDate } from './shared.ts';
import { LoadingLine } from '../ui.tsx';
import { RetryBlock } from '../RetryBlock.tsx';

/** "116,67 kg": the estimate in ro-RO notation with the unit of the set (BR-015: never converted). */
const estimateValue = (estimate: OneRepMaxEstimate): string => `${formatDecimal(estimate.value)} ${estimate.unit}`;
const load = (value: Decimal, unit: LoadUnit): string => `${formatDecimal(value)} ${unit}`;

function RecordsSection({ records, today }: { records: ExerciseRecords; today: CivilDate }) {
  const theme = useTheme();
  const { heaviest, bestVolume, bestEstimate } = records;
  if (!heaviest && !bestVolume && !bestEstimate) return null;
  const at = (value: string, date: CivilDate) => t('exerciseHistory.recordAt', { value, date: shortDate(date, today) });
  const model = (e: OneRepMaxEstimate) =>
    t('exerciseHistory.estimate', { model: EPLEY_MODEL.name, version: `v${e.version}` });
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header">{t('exerciseHistory.records')}</AppText>
      {heaviest ? (
        <ListRow
          title={t('exerciseHistory.heaviest')}
          subtitle={at(load(heaviest.loadValue, heaviest.loadUnit), heaviest.sessionDate)}
        />
      ) : null}
      {bestVolume ? (
        <ListRow
          title={t('exerciseHistory.bestVolume')}
          subtitle={at(
            t('exerciseHistory.volume', { value: formatDecimal(bestVolume.volumeKgReps, 2) }),
            bestVolume.sessionDate,
          )}
        />
      ) : null}
      {bestEstimate ? (
        <ListRow
          title={t('exerciseHistory.bestEstimate')}
          subtitle={[
            at(estimateValue(bestEstimate.estimate), bestEstimate.sessionDate),
            model(bestEstimate.estimate),
          ].join(' · ')}
        />
      ) : null}
    </View>
  );
}

/** The one unit of the progress points (F-097): the shared one, else kg. */
const progressUnit = (points: ReadonlyArray<ProgressPoint>): LoadUnit =>
  points.every((p) => p.loadUnit === points[0]?.loadUnit) ? (points[0]?.loadUnit ?? 'kg') : 'kg';

/** One row of the list: the progress points (as text, F-097) come first, then the sets. */
type Item =
  | { kind: 'progressHeader'; unit: LoadUnit }
  | { kind: 'point'; point: ProgressPoint; unit: LoadUnit }
  | { kind: 'setsHeader' }
  | { kind: 'set'; row: ReturnType<typeof exerciseRows>[number]; estimate: OneRepMaxEstimate | null };

const itemKey = (item: Item): string =>
  item.kind === 'point' ? `p-${item.point.sessionId}` : item.kind === 'set' ? `s-${item.row.set.id}` : item.kind;

function historyOf(sessions: ReadonlyArray<WorkoutSession>, exerciseId: Uuid) {
  const rows = exerciseRows(sessions, exerciseId);
  const records = exerciseRecords({ exerciseId, sessions });
  const points = exerciseProgress({ exerciseId, sessions });
  const unit = progressUnit(points);
  const progress: Item[] = points.map((point) => ({ kind: 'point', point, unit }));
  const items: Item[] =
    rows.length === 0
      ? []
      : [
          ...(progress.length > 0 ? [{ kind: 'progressHeader', unit } as const, ...progress] : []),
          { kind: 'setsHeader' },
          ...rows.map((row): Item => ({ kind: 'set', row, estimate: estimateForSet(row.set) })),
        ];
  return { name: rows[0]?.set.exerciseName, records, items };
}

export function ExerciseHistoryScreen({ exerciseId }: { exerciseId: Uuid }) {
  const theme = useTheme();
  const { accountId, today } = useJournalContext();
  const [sessions, reload] = useLoad(() => strengthData.listExerciseSessions(exerciseId), {
    key: accountId === null ? null : `${accountId}|history|${exerciseId}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const loaded = sessions.status === 'ready' ? sessions.value : null;
  const history = useMemo(() => (loaded ? historyOf(loaded, exerciseId) : null), [loaded, exerciseId]);
  if (accountId === null) return null;

  if (!history) {
    return (
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
        <AppText variant="title">{t('exerciseHistory.title')}</AppText>
        {sessions.status === 'loading' ? <LoadingLine /> : null}
        {sessions.status === 'error' ? <RetryBlock onRetry={reload} /> : null}
      </Screen>
    );
  }

  const renderItem = (item: Item) => {
    switch (item.kind) {
      case 'progressHeader':
        return (
          <View style={{ gap: theme.spacing.space2 }}>
            <AppText accessibilityRole="header">{t('exerciseHistory.progress')}</AppText>
            <AppText variant="caption" color="muted">
              {t('exerciseHistory.progressAxis', { unit: item.unit })}
            </AppText>
          </View>
        );
      case 'point': {
        const p = item.point;
        const value = convertLoadForDisplay({ value: p.loadValue, from: p.loadUnit, to: item.unit });
        return (
          <ListRow
            title={shortDate(p.sessionDate, today)}
            subtitle={load(value, item.unit)}
            onPress={() => strengthRoutes.session(p.sessionId)}
          />
        );
      }
      case 'setsHeader':
        return <AppText accessibilityRole="header">{t('exerciseHistory.sets')}</AppText>;
      case 'set': {
        const { session, set } = item.row;
        const { estimate } = item;
        const parts = [
          setSummary(set),
          FEATURE_F_050 ? effortText(set) : '',
          history.records.newRecordSetIds.has(set.id) ? t('exerciseHistory.newRecord') : '',
          estimate
            ? `${t('exerciseHistory.estimate', { model: EPLEY_MODEL.name, version: `v${estimate.version}` })} ${estimateValue(estimate)}`
            : '',
        ].filter(Boolean);
        return (
          <ListRow
            title={shortDate(session.sessionDate, today)}
            subtitle={parts.join(' · ')}
            onPress={() => strengthRoutes.session(session.id)}
          />
        );
      }
    }
  };

  // A FlatList, so a long history is drawn a window at a time.
  return (
    <Screen>
      <FlatList
        data={history.items}
        keyExtractor={itemKey}
        extraData={today}
        contentContainerStyle={{ gap: theme.spacing.space2 }}
        ListHeaderComponent={
          <View style={{ gap: theme.spacing.space4 }}>
            <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
            <AppText variant="title">{history.name ?? t('exerciseHistory.title')}</AppText>
            {FEATURE_F_007 ? <CatalogAbout exerciseId={exerciseId} /> : null}
            {history.items.length === 0 ? (
              <AppText color="muted">{t('exerciseHistory.empty')}</AppText>
            ) : (
              <RecordsSection records={history.records} today={today} />
            )}
          </View>
        }
        renderItem={({ item }) => renderItem(item)}
        ListFooterComponent={
          FEATURE_F_054 && history.items.length > 0 ? (
            <Button
              variant="secondary"
              label={tReassign('strength.reassign.link')}
              onPress={() => router.push(reassignHref(exerciseId))}
            />
          ) : undefined
        }
      />
    </Screen>
  );
}
