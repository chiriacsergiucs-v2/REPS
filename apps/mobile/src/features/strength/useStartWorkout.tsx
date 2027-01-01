// Starting a workout on this device, free or following a routine (F-018, F-010): one start at a time; a draft that already
// exists asks to continue or discard it (D-315) in the drawn sheet with its painting. Web: strength/ui/useStartWorkout.ts.
import { t } from '@reps/i18n';
import { strengthData, type DraftRoutine, type WorkoutDraft } from '@reps/domain-strength';
import { AppText, BottomSheet, Button, HeroImage, useTheme } from '@reps/ui-native';
import { useRef, useState, type ReactElement } from 'react';
import { Alert, View } from 'react-native';
import { cancelRestEndNotification } from '../../platform/rest-alerts.ts';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { isFrozen } from './finish-effect.ts';

export function useStartWorkout(
  onProblem: (text: string | null) => void,
  onDiscarded?: () => void,
): [(routine?: DraftRoutine) => Promise<void>, ReactElement] {
  const theme = useTheme();
  const { accountId, now, zone } = useJournalContext();
  const starting = useRef(false);
  const [other, setOther] = useState<WorkoutDraft | null>(null);

  const discardOther = async (draft: WorkoutDraft) => {
    const done = await strengthData.discardDraft(draft);
    if (!done.ok)
      return onProblem(t(done.error.kind === 'unconfirmed' ? 'active.unconfirmedNoDiscard' : 'active.discardFailed'));
    void cancelRestEndNotification();
    onDiscarded?.();
  };

  const confirmDiscardOther = (draft: WorkoutDraft) => {
    setOther(null);
    Alert.alert(t('active.discard'), t('active.discardConfirm'), [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('active.discard'), style: 'destructive', onPress: () => void discardOther(draft) },
    ]);
  };

  const start = async (routine?: DraftRoutine) => {
    // A second press while the draft is being made starts nothing.
    if (accountId === null || starting.current) return;
    starting.current = true;
    onProblem(null);
    const started = await strengthData.startDraft({ accountId, now: now(), zone, routine });
    starting.current = false;
    if (started.ok) return strengthRoutes.active();
    if (started.error.kind === 'session_active') return setOther(started.error.draft);
    onProblem(
      started.error.kind === 'unreadable'
        ? t('workouts.draftUnreadable')
        : started.error.kind === 'id_unavailable'
          ? t('error.generic')
          : t('active.storageUnavailable'),
    );
  };

  const dialog = (
    <BottomSheet
      open={other !== null}
      title={t('resume.title')}
      onClose={() => setOther(null)}
      footer={
        <View style={{ gap: theme.spacing.space2 }}>
          <Button
            label={t('journal.resumeWorkout')}
            onPress={() => {
              setOther(null);
              strengthRoutes.active();
            }}
          />
          {other && !isFrozen(other) ? (
            <Button variant="dangerSoft" label={t('active.discard')} onPress={() => confirmDiscardOther(other)} />
          ) : null}
          <Button variant="secondary" label={t('action.cancel')} onPress={() => setOther(null)} />
        </View>
      }
    >
      <View style={{ alignItems: 'center', gap: theme.spacing.space2 }}>
        <HeroImage art="antrenament-in-desfasurare" variant="thumb" />
        <AppText>{t('resume.body')}</AppText>
      </View>
    </BottomSheet>
  );
  return [start, dialog];
}
