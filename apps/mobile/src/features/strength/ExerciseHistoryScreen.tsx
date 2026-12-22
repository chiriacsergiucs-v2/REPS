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
  convertLoad,
  EPLEY_MODEL,
  estimateForSet,
  exerciseProgress,
  exerciseRecords,
  strengthData,
  type ExerciseRecords,
  type LoadUnit,
  type OneRepMaxEstimate,
  type PerformedSet,
  type ProgressPoint,
  type WorkoutSession,
} from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, Button, ListRow, Screen, StatusBanner, useTheme } from '@reps/ui-native';
import { View } from 'react-native';
import { tReassign } from '@reps/i18n/reassign';
import { router } from 'expo-router';
import { useJournalContext } from '../journal-context.ts';
import { FEATURE_F_054 } from '../feature-constants.ts';
import { reassignHref, strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { setSummary, shortDate } from './shared.ts';
import { LoadingLine } from '../ui.tsx';

type Row = { session: WorkoutSession; set: PerformedSet };

/** "116,67 kg": the estimate in ro-RO notation with the unit of the set (BR-015: never converted). */
const estimateValue = (estimate: OneRepMaxEstimate): string => `${formatDecimal(estimate.value)} ${estimate.unit}`;
const load = (value: Decimal, unit: LoadUnit): string => `${formatDecimal(value)} ${unit}`;

/** The confirmed sets of one exercise, newest session first and, within a session, in set order. */
function rowsOf(sessions: ReadonlyArray<WorkoutSession>, exerciseId: Uuid): Row[] {
  return [...sessions]
    .filter((s) => s.deletedAt === null)
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate) || b.confirmedAt.localeCompare(a.confirmedAt))
    .flatMap((session) =>
      session.sets
        .filter((set) => set.exerciseId === exerciseId)
        .sort((a, b) => a.position - b.position)
        .map((set) => ({ session, set })),
    );
}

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

/** The progress points as text (F-097): date and heaviest load of each session; one unit when they share one, else kg. */
function ProgressSection({ points, today }: { points: ReadonlyArray<ProgressPoint>; today: CivilDate }) {
  const theme = useTheme();
  if (points.length === 0) return null;
  const unit: LoadUnit = points.every((p) => p.loadUnit === points[0]?.loadUnit) ? (points[0]?.loadUnit ?? 'kg') : 'kg';
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header">{t('exerciseHistory.progress')}</AppText>
      <AppText variant="caption" color="muted">
        {t('exerciseHistory.progressAxis', { unit })}
      </AppText>
      {points.map((p) => {
        const value = p.loadUnit === unit ? p.loadValue : (convertLoad(p.loadValue, p.loadUnit, unit) as Decimal);
        return (
          <ListRow
            key={p.sessionId}
            title={shortDate(p.sessionDate, today)}
            subtitle={load(value, unit)}
            onPress={() => strengthRoutes.session(p.sessionId)}
          />
        );
      })}
    </View>
  );
}

export function ExerciseHistoryScreen({ exerciseId }: { exerciseId: Uuid }) {
  const { accountId, today } = useJournalContext();
  const [sessions, reload] = useLoad(() => strengthData.listExerciseSessions(exerciseId), {
    key: accountId === null ? null : `${accountId}|history|${exerciseId}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  if (accountId === null) return null;

  if (sessions.status !== 'ready') {
    return (
      <Screen scroll>
        <Button variant="secondary" label={t('action.back')} onPress={strengthRoutes.back} />
        <AppText variant="title">{t('exerciseHistory.title')}</AppText>
        {sessions.status === 'loading' ? <LoadingLine /> : null}
        {sessions.status === 'error' ? (
          <>
            <StatusBanner tone="error" message={t('error.generic')} />
            <Button variant="secondary" label={t('action.retry')} onPress={reload} />
          </>
        ) : null}
      </Screen>
    );
  }

  const rows = rowsOf(sessions.value, exerciseId);
  const name = rows[0]?.set.exerciseName;
  const records = exerciseRecords({ exerciseId, sessions: sessions.value });
  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={strengthRoutes.back} />
      <AppText variant="title">{name ?? t('exerciseHistory.title')}</AppText>
      {rows.length === 0 ? (
        <AppText color="muted">{t('exerciseHistory.empty')}</AppText>
      ) : (
        <>
          <RecordsSection records={records} today={today} />
          <ProgressSection points={exerciseProgress({ exerciseId, sessions: sessions.value })} today={today} />
          <AppText accessibilityRole="header">{t('exerciseHistory.sets')}</AppText>
          {rows.map(({ session, set }) => {
            const estimate = estimateForSet(set);
            const parts = [
              setSummary(set),
              records.newRecordSetIds.has(set.id) ? t('exerciseHistory.newRecord') : '',
              estimate
                ? `${t('exerciseHistory.estimate', { model: EPLEY_MODEL.name, version: `v${estimate.version}` })} ${estimateValue(estimate)}`
                : '',
            ].filter(Boolean);
            return (
              <ListRow
                key={set.id}
                title={shortDate(session.sessionDate, today)}
                subtitle={parts.join(' · ')}
                onPress={() => strengthRoutes.session(session.id)}
              />
            );
          })}
          {FEATURE_F_054 ? (
            <Button
              variant="secondary"
              label={tReassign('strength.reassign.link')}
              onPress={() => router.push(reassignHref(exerciseId))}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}
