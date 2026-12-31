// Import 3/5, exercises (SCR-052, F-023 step 4; BR-040, D-333, UI-D12, OPEN-310; native). Each distinct label of the file is
// linked to an own exercise, to a new exercise, or left unlinked. An exact name match (C-TR-09, equal name keys only) is
// offered but never selected for the client. New exercises are only noted here: they travel in the import command and are
// created inside it, so cancelling creates nothing (UI-D12).
import { distinctLabels, suggestExactMatches, rowsOf, stepReady, updateWizard } from '@reps/domain-transfer';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import {
  AppText,
  Button,
  ChoiceGroup,
  Card,
  useReduceMotion,
  StatusBarStrip,
  useScreenPadding,
  useTheme,
  useModalFocus,
} from '@reps/ui-native';
import { useCallback, useState } from 'react';
import { FlatList, Modal, View } from 'react-native';
import { LoadingLine } from '../ui.tsx';
import {
  pluralText,
  useHoldWhileSending,
  useStepRedirect,
  useTransferContext,
  WizardActions,
  WizardPage,
  type TransferContext,
} from './shared.tsx';
import { useWizard } from './wizard-hooks.ts';
import { useLoad } from '../useLoad.ts';
import { RetryBlock } from '../RetryBlock.tsx';

type Choice = 'suggested' | 'choose' | 'new' | 'leave';

export function ExercisesScreen() {
  const host = useTransferContext();
  if ('redirect' in host) return host.redirect;
  return <ExercisesStep ctx={host.ctx} />;
}

function ExercisesStep({ ctx }: { ctx: TransferContext }) {
  const state = useWizard(ctx.accountId);
  useHoldWhileSending(state.phase);
  const ready = stepReady(state, 3);
  const [read, reload] = useLoad(useCallback(() => ctx.data.listExercises(), [ctx.data]));
  const exercises =
    read.status === 'ready' ? read.value : read.status === 'error' ? { error: read.error } : ('loading' as const);
  const [picking, setPicking] = useState<string | null>(null);
  useStepRedirect(ready, ctx.nav);
  const rows = rowsOf(state);
  if (!ready || !rows) return null;

  const labels = distinctLabels(rows);
  const list = Array.isArray(exercises) ? exercises : [];
  const suggestions = suggestExactMatches(
    labels.map((l) => l.label),
    list,
  );
  const nameOf = (id: Uuid) => list.find((e) => e.id === id)?.name ?? '';
  const link = (label: string, next: (typeof state.links)[string]) =>
    updateWizard((s) => ({ links: { ...s.links, [label]: next } }));

  const choiceOf = (label: string): Choice | null => {
    const current = state.links[label];
    if (!current) return null;
    if (current.kind === 'new') return 'new';
    if (current.kind === 'unlinked') return 'leave';
    return current.exerciseId === suggestions[label] ? 'suggested' : 'choose';
  };
  const onChoice = (label: string, choice: Choice) => {
    const suggested = suggestions[label];
    if (choice === 'suggested' && suggested) link(label, { kind: 'existing', exerciseId: suggested });
    else if (choice === 'new') link(label, { kind: 'new' });
    else if (choice === 'leave') link(label, { kind: 'unlinked' });
    else setPicking(label);
  };

  const renderLabel = ({ label, rows: count }: (typeof labels)[number]) => {
    const suggested = suggestions[label] ?? null;
    const current = state.links[label];
    const chosenOther = current?.kind === 'existing' && current.exerciseId !== suggested ? current : null;
    const options: { value: Choice; label: string }[] = [
      suggested
        ? { value: 'suggested', label: t('import.exSuggested', { name: nameOf(suggested) }) }
        : {
            value: 'choose',
            label: chosenOther ? t('import.exLinked', { name: nameOf(chosenOther.exerciseId) }) : t('import.exChoose'),
          },
      { value: 'new', label: t('import.exCreate', { label }) },
      { value: 'leave', label: t('import.exLeave') },
    ];
    const unlinked = !current || current.kind === 'unlinked';
    return (
      <Card>
        <AppText accessibilityRole="header">{label}</AppText>
        <AppText variant="caption" color="muted">
          {pluralText(t('import.exRows', { n: String(count) }), count)}
        </AppText>
        <ChoiceGroup<Choice>
          layout="stack"
          legend={label}
          value={choiceOf(label)}
          options={options}
          onChange={(choice) => onChoice(label, choice)}
        />
        {unlinked ? (
          <AppText variant="caption" color="muted">
            {t('import.exUnlinkedNote')}
          </AppText>
        ) : null}
      </Card>
    );
  };

  return (
    <>
      <WizardPage
        step={3}
        heading={t('import.exTitle')}
        back={state.phase === 'editing' ? () => ctx.nav.go(ctx.nav.columns) : undefined}
        list={{
          data: Array.isArray(exercises) ? labels : [],
          keyExtractor: (item) => item.label,
          renderItem: renderLabel,
          footer: (
            <WizardActions
              ctx={ctx}
              state={state}
              onContinue={() => ctx.nav.go(ctx.nav.preview)}
              {...(labels.length === 0 ? { blockedReason: t('import.exNone') } : {})}
            />
          ),
        }}
      >
        {exercises === 'loading' ? <LoadingLine /> : null}
        {exercises !== 'loading' && !Array.isArray(exercises) ? (
          <RetryBlock error={exercises.error} onRetry={reload} />
        ) : null}
        {labels.length === 0 ? <AppText>{t('import.exNone')}</AppText> : null}
      </WizardPage>
      {picking !== null ? (
        <ExercisePicker
          exercises={list}
          onPick={(exerciseId) => {
            link(picking, { kind: 'existing', exerciseId });
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </>
  );
}

/** The choice of an own exercise for one label: a virtualized list in its own window (a long library stays smooth). */
function ExercisePicker({
  exercises,
  onPick,
  onClose,
}: {
  exercises: ReadonlyArray<{ id: Uuid; name: string }>;
  onPick: (id: Uuid) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const padding = useScreenPadding();
  const reduceMotion = useReduceMotion();
  const { titleRef, focusTitle } = useModalFocus(true);
  const gap = theme.spacing.space2;
  return (
    <Modal visible animationType={reduceMotion ? 'fade' : 'slide'} onRequestClose={onClose} onShow={focusTitle}>
      <View
        style={{ flex: 1, backgroundColor: theme.colors.surface100 }}
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
      >
        <FlatList
          contentContainerStyle={{ ...padding, gap }}
          data={[...exercises].sort((a, b) => a.name.localeCompare(b.name, 'ro'))}
          keyExtractor={(exercise) => exercise.id}
          ListHeaderComponent={
            <View style={{ gap }}>
              <Button label={t('action.cancel')} variant="secondary" onPress={onClose} />
              <AppText ref={titleRef} accessibilityRole="header">
                {t('import.exChoose')}
              </AppText>
            </View>
          }
          renderItem={({ item }) => <Button label={item.name} variant="secondary" onPress={() => onPick(item.id)} />}
        />
        <StatusBarStrip />
      </View>
    </Modal>
  );
}
