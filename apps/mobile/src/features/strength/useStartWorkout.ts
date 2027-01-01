// Starting a workout on this device, free or following a routine (F-018, F-010): one start at a time; a draft that already
// exists asks to continue or discard it (D-315). Web: strength/ui/useStartWorkout.ts.
import { t } from '@reps/i18n';
import { strengthData, type DraftRoutine, type WorkoutDraft } from '@reps/domain-strength';
import { useRef } from 'react';
import { Alert } from 'react-native';
import { cancelRestEndNotification } from '../../platform/rest-alerts.ts';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { isFrozen } from './finish-effect.ts';

export function useStartWorkout(onProblem: (text: string | null) => void, onDiscarded?: () => void) {
  const { accountId, now, zone } = useJournalContext();
  const starting = useRef(false);

  const discardOther = async (other: WorkoutDraft) => {
    const done = await strengthData.discardDraft(other);
    if (!done.ok)
      return onProblem(t(done.error.kind === 'unconfirmed' ? 'active.unconfirmedNoDiscard' : 'active.discardFailed'));
    void cancelRestEndNotification();
    onDiscarded?.();
  };

  const confirmDiscardOther = (other: WorkoutDraft) =>
    Alert.alert(t('active.discard'), t('active.discardConfirm'), [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('active.discard'), style: 'destructive', onPress: () => void discardOther(other) },
    ]);

  return async (routine?: DraftRoutine) => {
    // A second press while the draft is being made starts nothing.
    if (accountId === null || starting.current) return;
    starting.current = true;
    onProblem(null);
    const started = await strengthData.startDraft({ accountId, now: now(), zone, routine });
    starting.current = false;
    if (started.ok) return strengthRoutes.active();
    if (started.error.kind === 'session_active') {
      const other = started.error.draft;
      Alert.alert(t('resume.title'), t('resume.body'), [
        ...(isFrozen(other)
          ? []
          : [{ text: t('active.discard'), style: 'destructive' as const, onPress: () => confirmDiscardOther(other) }]),
        { text: t('action.cancel'), style: 'cancel' as const },
        { text: t('journal.resumeWorkout'), onPress: () => strengthRoutes.active() },
      ]);
      return;
    }
    onProblem(
      started.error.kind === 'unreadable'
        ? t('workouts.draftUnreadable')
        : started.error.kind === 'id_unavailable'
          ? t('error.generic')
          : t('active.storageUnavailable'),
    );
  };
}
