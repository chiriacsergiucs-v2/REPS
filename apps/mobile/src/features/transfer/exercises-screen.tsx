// Import 3/5, exercises (SCR-052, F-023 step 4; BR-040, D-333, UI-D12, OPEN-310; native). Each distinct label of the file is
// linked to an own exercise, to a new exercise, or left unlinked. An exact name match (C-TR-09, equal name keys only) is
// offered but never selected for the client. New exercises are only noted here: they travel in the import command and are
// created inside it, so cancelling creates nothing (UI-D12).
import { distinctLabels, suggestExactMatches } from '@reps/domain-transfer';
import type { Exercise } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { AppText, Button, ChoiceGroup } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Card, LoadingLine, RetryLine } from '../ui.tsx';
import { pluralText, useTransferContext, WizardActions, WizardPage, type TransferContext } from './shared.tsx';
import { rowsOf, stepReady, updateWizard } from '@reps/domain-transfer';
import { useWizard } from './wizard-hooks.ts';

type Choice = 'suggested' | 'choose' | 'new' | 'leave';

export function ExercisesScreen() {
  const host = useTransferContext();
  if ('redirect' in host) return host.redirect;
  return <ExercisesStep ctx={host.ctx} />;
}

function ExercisesStep({ ctx }: { ctx: TransferContext }) {
  const state = useWizard(ctx.accountId);
  const ready = stepReady(state, 3);
  const [exercises, setExercises] = useState<Exercise[] | 'loading' | { error: { readonly kind: string } }>('loading');
  const [picking, setPicking] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!ready) ctx.nav.go(ctx.nav.file, { replace: true });
  }, [ready, ctx.nav]);
  useEffect(() => {
    let live = true;
    void ctx.data.listExercises().then((r) => live && setExercises(r.ok ? r.value : { error: r.error }));
    return () => {
      live = false;
    };
  }, [ctx.data, attempt]);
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

  return (
    <WizardPage step={3} heading={t('import.exTitle')}>
      {exercises === 'loading' ? <LoadingLine /> : null}
      {exercises !== 'loading' && !Array.isArray(exercises) ? (
        <RetryLine error={exercises.error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : null}
      {labels.length === 0 ? <AppText>{t('import.exNone')}</AppText> : null}
      {Array.isArray(exercises)
        ? labels.map(({ label, rows: count }) => {
            const suggested = suggestions[label] ?? null;
            const current = state.links[label];
            const chosenOther = current?.kind === 'existing' && current.exerciseId !== suggested ? current : null;
            const options: { value: Choice; label: string }[] = [
              suggested
                ? { value: 'suggested', label: t('import.exSuggested', { name: nameOf(suggested) }) }
                : {
                    value: 'choose',
                    label: chosenOther
                      ? t('import.exLinked', { name: nameOf(chosenOther.exerciseId) })
                      : t('import.exChoose'),
                  },
              { value: 'new', label: t('import.exCreate', { label }) },
              { value: 'leave', label: t('import.exLeave') },
            ];
            const unlinked = !current || current.kind === 'unlinked';
            return (
              <Card key={label}>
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
                {picking === label ? (
                  <View style={{ gap: 8 }}>
                    <AppText variant="caption" color="muted">
                      {t('import.exChoose')}
                    </AppText>
                    {[...list]
                      .sort((a, b) => a.name.localeCompare(b.name, 'ro'))
                      .map((exercise) => (
                        <Button
                          key={exercise.id}
                          label={exercise.name}
                          variant="secondary"
                          onPress={() => {
                            link(label, { kind: 'existing', exerciseId: exercise.id });
                            setPicking(null);
                          }}
                        />
                      ))}
                    <Button label={t('action.cancel')} variant="secondary" onPress={() => setPicking(null)} />
                  </View>
                ) : null}
              </Card>
            );
          })
        : null}
      <WizardActions
        ctx={ctx}
        state={state}
        back={ctx.nav.columns}
        onContinue={() => ctx.nav.go(ctx.nav.preview)}
        {...(labels.length === 0 ? { blockedReason: t('import.exNone') } : {})}
      />
    </WizardPage>
  );
}
