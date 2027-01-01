// SCR-052 Import 3/5 — exercises (F-023 step 4; BR-040, D-333, UI-D12, OPEN-310; screens.md). Each distinct label of
// the file is linked to an own exercise, to a new exercise, or left unlinked. An exact name match (C-TR-09, equal name
// keys only) is offered but never selected for the client (UIAC-SCR052-02). New exercises are only noted here: they
// travel in the import command and are created inside it, so cancelling creates nothing (UI-D12).
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { Button, ChoiceGroup, Dialog, LoadingState, ReadError } from '../../../ui-kit/index.ts';
import type { Exercise } from '@reps/domain-strength';
import { distinctLabels, suggestExactMatches } from '@reps/domain-transfer/model';
import { pluralText, WizardActions, WizardPage, type TransferContext } from './shared.tsx';
import { rowsOf, stepReady, updateWizard } from '@reps/domain-transfer';
import { useHeldImport, useWizard } from './wizard-hooks.ts';
import './transfer.css';

type Choice = 'suggested' | 'linked' | 'new' | 'leave';

export function ExercisesScreen({ ctx }: { ctx: TransferContext }): ReactElement | null {
  const state = useWizard(ctx.accountId);
  useHeldImport(ctx, state);
  const ready = stepReady(state, 3);
  const [exercises, setExercises] = useState<Exercise[] | 'loading' | 'failed' | 'truncated'>('loading');
  const [picking, setPicking] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!ready) ctx.nav.go(ctx.nav.file, { replace: true });
  }, [ready, ctx.nav]);
  useEffect(() => {
    let live = true;
    void ctx.data
      .listExercises()
      .then((r) => live && setExercises(r.ok ? r.value : r.error.kind === 'truncated' ? 'truncated' : 'failed'));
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
    return current.exerciseId === suggestions[label] ? 'suggested' : 'linked';
  };

  const onChoice = (label: string, choice: Choice) => {
    const suggested = suggestions[label];
    if (choice === 'suggested' && suggested) link(label, { kind: 'existing', exerciseId: suggested });
    else if (choice === 'new') link(label, { kind: 'new' });
    else if (choice === 'leave') link(label, { kind: 'unlinked' });
  };

  // Without the exercise list no label can be linked: every label would go on unlinked (A4-14).
  const blockedReason = !Array.isArray(exercises)
    ? t(exercises === 'loading' ? 'state.loading' : exercises === 'truncated' ? 'state.truncated' : 'error.generic')
    : labels.length === 0
      ? t('import.exNone')
      : undefined;

  return (
    <WizardPage step={3} heading={t('import.exTitle')}>
      {exercises === 'loading' ? <LoadingState rows={2} /> : null}
      {exercises === 'failed' || exercises === 'truncated' ? (
        <ReadError
          text={t(exercises === 'truncated' ? 'state.truncated' : 'error.generic')}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : null}
      {labels.length === 0 ? <p role="alert">{t('import.exNone')}</p> : null}
      {Array.isArray(exercises) ? (
        <ul className="import__labels">
          {labels.map(({ label, rows: count }) => {
            const suggested = suggestions[label] ?? null;
            const current = state.links[label];
            const chosenOther = current?.kind === 'existing' && current.exerciseId !== suggested ? current : null;
            const options: { value: Choice; label: string }[] = [
              ...(suggested
                ? [{ value: 'suggested' as const, label: t('import.exSuggested', { name: nameOf(suggested) }) }]
                : []),
              ...(chosenOther
                ? [
                    {
                      value: 'linked' as const,
                      label: t('import.exLinked', { name: nameOf(chosenOther.exerciseId) }),
                    },
                  ]
                : []),
              { value: 'new', label: t('import.exCreate', { label }) },
              { value: 'leave', label: t('import.exLeave') },
            ];
            const unlinked = !current || current.kind === 'unlinked';
            return (
              <li key={label} className="card">
                {/* The group sits inside the list item so the list keeps its listitem children (axe `list`, G-110). */}
                <div className="import__label" role="group" aria-label={label}>
                  <h3>{label}</h3>
                  <p>{pluralText(t('import.exRows', { n: String(count) }), count)}</p>
                  <ChoiceGroup<Choice>
                    legend={label}
                    appearance="radios"
                    value={choiceOf(label)}
                    options={options}
                    onChange={(choice) => onChoice(label, choice)}
                  />
                  {/* A button, not a radio: arrow keys select radios, and selecting must not open a dialog. */}
                  {!suggested ? (
                    <Button
                      variant="text"
                      accessibleName={t('a11y.itemAction', {
                        action: t(chosenOther ? 'import.exChange' : 'import.exChoose'),
                        item: label,
                      })}
                      onPress={() => setPicking(label)}
                    >
                      {t(chosenOther ? 'import.exChange' : 'import.exChoose')}
                    </Button>
                  ) : null}
                  {unlinked ? <p className="field__hint">{t('import.exUnlinkedNote')}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      <Dialog open={picking !== null} title={t('import.exChoose')} onClose={() => setPicking(null)}>
        <ul className="import__picker">
          {[...list]
            .sort((a, b) => a.name.localeCompare(b.name, 'ro'))
            .map((exercise) => (
              <li key={exercise.id}>
                <Button
                  variant="secondary"
                  onPress={() => {
                    if (picking !== null) link(picking, { kind: 'existing', exerciseId: exercise.id });
                    setPicking(null);
                  }}
                >
                  {exercise.name}
                </Button>
              </li>
            ))}
        </ul>
      </Dialog>
      <WizardActions
        ctx={ctx}
        state={state}
        back={ctx.nav.columns}
        onContinue={() => ctx.nav.go(ctx.nav.preview)}
        {...(blockedReason !== undefined ? { blockedReason } : {})}
      />
    </WizardPage>
  );
}
