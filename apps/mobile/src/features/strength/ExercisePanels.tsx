// The native exercise panels of the active workout (web: SCR-025 Plates, SCR-027 Reminder, SCR-028 Rename; dialogs.tsx):
// rename an exercise (C-ST-03; the history stays with it), a private reminder cue (C-ST-21, C-ST-22; F-056: a text only the
// person sees, never shown to a trainer; no notification is scheduled) and the plate breakdown of a target load on the person's
// typed equipment (C-ST-18, C-ST-19; F-051). Each write is one command with an operation id kept until a definitive answer
// (`runWithPending`, BR-019); errors show in place and are never thrown (QG-15). No default bar mass, plate set or rest
// duration is offered (D-328, D-331). The plate result never changes the set (AC-F051).
import { formatDecimal, t } from '@reps/i18n';
import {
  computePlateBreakdown,
  strengthData,
  validateExerciseName,
  type Equipment,
  type Exercise,
  type LoadUnit,
  type PlateResult,
  type Reminder,
} from '@reps/domain-strength';
import { parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import type { AccountId } from '@reps/shared/ids';
import { AppText, Button, ChoiceGroup, StatusBanner, TextField, useAnnounce, useTheme } from '@reps/ui-native';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useSingleFlight } from '../use-single-flight.ts';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { NoteField } from '../ui.tsx';
import { unitOptions } from './SetFields.tsx';
import { commandText, inputText } from './shared.ts';

/** C-ST-03: the new name; a name the person already has is refused by the server (`name_taken`). */
export function RenamePanel(props: {
  exercise: Exercise;
  onRenamed: (exercise: Exercise) => void;
  /** The server holds a newer revision: the screen reads the lists again, so the next save can pass. */
  onStale: () => void;
  onInput: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { exercise, onRenamed, onStale, onInput, onClose } = props;
  const { accountId } = useJournalContext();
  const [text, setText] = useState(exercise.name);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);

  const save = async () => {
    if (accountId === null || writing.current) return;
    const typed = validateExerciseName(text);
    if (!typed.ok) return setError(t('exercise.nameRequired'));
    const input = { exerciseId: exercise.id, baseRevision: exercise.revision, name: typed.value };
    writing.current = true;
    setBusy(true);
    const done = await runWithPending(
      pendingKey(accountId, 'strength_rename_exercise', exercise.id),
      input,
      (operationId) => strengthData.renameExercise(input, { operationId, accountId }),
    );
    writing.current = false;
    setBusy(false);
    if (done.ok) return onRenamed(done.value);
    const e = done.error;
    if (e.kind === 'unauthenticated') return strengthRoutes.signIn();
    if (e.kind === 'invalid' && e.code === 'name_taken') return setError(t('rename.duplicate'));
    if (e.kind === 'stale_revision') {
      onStale();
      return setError(t('conflict.title'));
    }
    setError(commandText(e));
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <TextField
        label={t('rename.label')}
        value={text}
        autoCapitalize="sentences"
        onChangeText={(v) => (setText(v), setError(null), onInput())}
      />
      <AppText variant="caption" color="muted">
        {t('rename.history')}
      </AppText>
      {error ? <StatusBanner tone="error" message={error} /> : null}
      <Button label={t('action.save')} disabled={busy} onPress={() => void save()} />
      <Button variant="secondary" label={t('action.close')} onPress={onClose} />
    </View>
  );
}

/** Undo of a removed reminder (C-ST-22): the same revision the removal answered, under its own held operation id. */
export async function restoreReminder(accountId: AccountId, removed: Reminder) {
  const input = { exerciseId: removed.exerciseId, baseRevision: removed.revision, deleted: false };
  return runWithPending(
    pendingKey(accountId, 'strength_set_reminder_deleted', removed.exerciseId, 'undo'),
    input,
    (operationId) => strengthData.setReminderDeleted(input, { operationId, accountId }),
  );
}

/** C-ST-21 and C-ST-22: a private cue for the exercise. */
export function ReminderPanel(props: {
  exercise: Exercise;
  reminder: Reminder | null;
  onChanged: (reminder: Reminder) => void;
  /** The reminder was removed: the screen offers Undo. */
  onRemoved: (reminder: Reminder) => void;
  onStale: () => void;
  onInput: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { exercise, reminder, onChanged, onRemoved, onStale, onInput, onClose } = props;
  const { accountId } = useJournalContext();
  const live = reminder && reminder.deletedAt === null ? reminder : null;
  const [text, setText] = useState(live?.body ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);

  const fail = (e: Parameters<typeof commandText>[0]) => {
    if (e.kind === 'unauthenticated') return strengthRoutes.signIn();
    if (e.kind === 'stale_revision') onStale();
    setError(commandText(e));
  };

  const save = async () => {
    if (accountId === null || text.trim() === '' || writing.current) return; // nothing is sent for an empty text
    const input = { exerciseId: exercise.id, baseRevision: reminder?.revision ?? 0, body: text };
    writing.current = true;
    setBusy(true);
    const done = await runWithPending(
      pendingKey(accountId, 'strength_save_reminder', exercise.id),
      input,
      (operationId) => strengthData.saveReminder(input, { operationId, accountId }),
    );
    writing.current = false;
    setBusy(false);
    if (!done.ok) return fail(done.error);
    onChanged(done.value);
    onClose();
  };

  const remove = async () => {
    if (accountId === null || !live || writing.current) return;
    const input = { exerciseId: exercise.id, baseRevision: live.revision, deleted: true };
    writing.current = true;
    setBusy(true);
    const done = await runWithPending(
      pendingKey(accountId, 'strength_set_reminder_deleted', exercise.id, 'delete'),
      input,
      (operationId) => strengthData.setReminderDeleted(input, { operationId, accountId }),
    );
    writing.current = false;
    setBusy(false);
    if (!done.ok) return fail(done.error);
    const removed = { ...live, ...done.value };
    onChanged(removed);
    onRemoved(removed);
    onClose();
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText variant="caption" color="muted">
        {t('reminder.private')}
      </AppText>
      <NoteField label={t('reminder.text')} value={text} minLines={3} onChangeText={(v) => (setText(v), onInput())} />
      {error ? <StatusBanner tone="error" message={error} /> : null}
      <Button label={t('action.save')} disabled={busy} onPress={() => void save()} />
      {live ? (
        <Button variant="danger" label={t('reminder.remove')} disabled={busy} onPress={() => void remove()} />
      ) : null}
      <Button variant="secondary" label={t('action.close')} onPress={onClose} />
    </View>
  );
}

type PairDraft = { mass: string; pairs: string };

/** C-ST-18 on the person's typed equipment, saved for next time (C-ST-19); the set is never changed. */
export function PlatesPanel(props: {
  equipment: Equipment | null;
  initialTarget: { value: string; unit: LoadUnit | null };
  onSaved: (equipment: Equipment) => void;
  onStale: () => void;
  onInput: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { equipment, initialTarget, onSaved, onStale, onInput, onClose } = props;
  const { accountId } = useJournalContext();
  const [unit, setUnit] = useState<LoadUnit | null>(equipment?.unit ?? initialTarget.unit);
  const [bar, setBar] = useState(equipment ? inputText(equipment.barMass) : '');
  const [collars, setCollars] = useState<'yes' | 'no' | null>(
    equipment ? (equipment.collarsCounted ? 'yes' : 'no') : null,
  );
  const [collarMass, setCollarMass] = useState(equipment?.collarMass ? inputText(equipment.collarMass) : '');
  const [pairs, setPairs] = useState<PairDraft[]>(
    equipment?.platePairs.map((p) => ({ mass: inputText(p.mass), pairs: String(p.pairs) })) ?? [],
  );
  const [target, setTarget] = useState(initialTarget.value);
  const [result, setResult] = useState<PlateResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  const [calculating, once] = useSingleFlight();

  const read = (raw: string): Decimal | null => {
    const parsed = parseDecimalRo(raw);
    return parsed.ok ? parsed.value : null;
  };

  const calculate = async () => {
    if (accountId === null) return;
    setResult(null);
    setNotSaved(false);
    const barMass = read(bar);
    if (!unit || !barMass) return setMessage(t('plates.barRequired'));
    const collarValue = collars === 'yes' ? read(collarMass) : null;
    if (collars === 'yes' && !collarValue) return setMessage(t('form.number'));
    // Digits only: Number() would read 1e1 and 0x10; a value that is not a plain positive integer is refused (QG-15).
    const platePairs = pairs.map((p) => ({
      mass: read(p.mass),
      pairs: /^[0-9]+$/.test(p.pairs) ? Number(p.pairs) : Number.NaN,
    }));
    if (platePairs.length === 0) return setMessage(t('plates.noPairs'));
    if (platePairs.some((p) => !p.mass || !Number.isSafeInteger(p.pairs) || p.pairs < 1)) {
      return setMessage(t('form.number'));
    }
    const targetValue = read(target);
    if (!targetValue) return setMessage(t('form.number'));
    const typed = {
      unit,
      barMass,
      collarsCounted: collars === 'yes',
      collarMass: collarValue,
      platePairs: platePairs.map((p) => ({ mass: p.mass as Decimal, pairs: p.pairs })),
    };
    const computed = computePlateBreakdown({ target: targetValue, targetUnit: unit, equipment: typed });
    if (!computed.ok) {
      return setMessage(computed.error.code === 'mixed_units' ? t('plates.mixedUnits') : t('form.number'));
    }
    setMessage(null);
    setResult(computed.value);
    const input = { baseRevision: equipment?.revision ?? 0, equipment: typed };
    const saved = await runWithPending(pendingKey(accountId, 'strength_save_equipment'), input, (operationId) =>
      strengthData.saveEquipment(input, { operationId, accountId }),
    );
    if (saved.ok) return onSaved(saved.value);
    if (saved.error.kind === 'stale_revision') onStale();
    setNotSaved(true);
  };

  /** One line per fact: "5 kg pe fiecare parte"; "Nu se poate forma" then "Cele mai apropiate: …". */
  const resultLines = (r: PlateResult): string[] => {
    const q = (d: Decimal) => [formatDecimal(d), unit ?? ''].join(' ').trim();
    switch (r.kind) {
      case 'plates':
        return [
          t('plates.result', {
            plates: r.perSide.map((p) => (p.count === 1 ? q(p.mass) : [p.count, '×', q(p.mass)].join(' '))).join(' + '),
          }),
        ];
      case 'bar_only':
        return [t('plates.barOnly')];
      case 'below_bar':
        return [t('plates.belowBar')];
      case 'cannot_be_assembled':
        return [
          t('plates.infeasible'),
          r.below && r.above
            ? t('plates.nearest', { below: q(r.below), above: q(r.above) })
            : r.below
              ? t('plates.nearestBelow', { below: q(r.below) })
              : r.above
                ? t('plates.nearestAbove', { above: q(r.above) })
                : '',
        ].filter(Boolean);
    }
  };

  useAnnounce(result ? resultLines(result).join(', ') : null);

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <ChoiceGroup
        legend={t('set.unit')}
        value={unit}
        options={unitOptions}
        onChange={(v) => (setUnit(v), onInput())}
      />
      <TextField
        label={t('plates.bar')}
        value={bar}
        keyboardType="decimal-pad"
        onChangeText={(v) => (setBar(v), onInput())}
      />
      <ChoiceGroup
        legend={t('plates.collars')}
        value={collars}
        options={[
          { value: 'yes', label: t('plates.collarsYes') },
          { value: 'no', label: t('plates.collarsNo') },
        ]}
        onChange={(v) => (setCollars(v), onInput())}
      />
      {collars === 'yes' ? (
        <TextField
          label={t('plates.collarMass')}
          value={collarMass}
          keyboardType="decimal-pad"
          onChangeText={(v) => (setCollarMass(v), onInput())}
        />
      ) : null}
      <AppText variant="caption" color="muted">
        {t('plates.pairs')}
      </AppText>
      {pairs.map((pair, index) => (
        <View key={index} style={{ gap: theme.spacing.space2 }}>
          <TextField
            label={t('plates.pairMass')}
            accessibilityLabel={t('a11y.ordinalItem', { item: t('plates.pairMass'), n: String(index + 1) })}
            value={pair.mass}
            keyboardType="decimal-pad"
            onChangeText={(v) => (
              setPairs((all) => all.map((p, i) => (i === index ? { ...p, mass: v } : p))),
              onInput()
            )}
          />
          <TextField
            label={t('plates.pairCount')}
            accessibilityLabel={t('a11y.ordinalItem', { item: t('plates.pairCount'), n: String(index + 1) })}
            value={pair.pairs}
            keyboardType="number-pad"
            onChangeText={(v) => (
              setPairs((all) => all.map((p, i) => (i === index ? { ...p, pairs: v } : p))),
              onInput()
            )}
          />
          <Button
            variant="secondary"
            label={t('plates.removePair')}
            accessibilityLabel={t('a11y.ordinalItem', { item: t('plates.removePair'), n: String(index + 1) })}
            onPress={() => (setPairs((all) => all.filter((_, i) => i !== index)), onInput())}
          />
        </View>
      ))}
      <Button
        variant="secondary"
        label={t('plates.addPair')}
        onPress={() => (setPairs((all) => [...all, { mass: '', pairs: '' }]), onInput())}
      />
      <TextField
        label={t('plates.target')}
        value={target}
        keyboardType="decimal-pad"
        onChangeText={(v) => (setTarget(v), onInput())}
      />
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {result ? (
        <View accessibilityLiveRegion="polite" style={{ gap: theme.spacing.space1 }}>
          {resultLines(result).map((line) => (
            <AppText key={line}>{line}</AppText>
          ))}
          <AppText variant="caption" color="muted">
            {t('plates.notWritten')}
          </AppText>
        </View>
      ) : null}
      {notSaved ? <StatusBanner tone="error" message={t('plates.inventoryNotSaved')} /> : null}
      <Button label={t('plates.calculate')} disabled={calculating} onPress={() => once(calculate)} />
      <Button variant="secondary" label={t('action.close')} onPress={onClose} />
    </View>
  );
}
