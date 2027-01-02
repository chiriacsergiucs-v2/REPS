// The owner's meals on the native day view (Tasks 231, 1078, F-124; web: food/ui/MealSlotsSection.tsx) and the form that
// names, adds, moves and removes them. The whole set is saved once, with the ids and at the revision read when the form
// opened, so a later re-read never lets Save overwrite another device's newer set. Leaving a saved meal out is asked first.
import { RetryBlock } from '../RetryBlock.tsx';
import { t } from '@reps/i18n';
import { tMeals, type W1FoodKey } from '@reps/i18n/w1food';
import {
  foodMealSlots,
  MAX_MEAL_SLOTS,
  mealDraft,
  mealRowProblem,
  mealSlotsInput,
  readOrSeedMealSlots,
  removedMeals,
  type MealDraft,
  type MealRow,
  type MealSlot,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import {
  AppText,
  Button,
  ConfirmDialog,
  StatusBanner,
  TextButton,
  TextField,
  useAnnounce,
  useTheme,
} from '@reps/ui-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { View, type TextInput } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { readFailureText } from '../read-failure.ts';
import { Row } from '../ui.tsx';
import { commandMessage } from './shared.ts';

export function MealSlotsSection(props: {
  accountId: AccountId;
  online: boolean;
  /** A change makes the slots read again. */
  reloadKey: number;
  onSlots: (slots: ReadonlyArray<MealSlot>) => void;
}) {
  const { accountId, online, reloadKey, onSlots } = props;
  const [slots, setSlots] = useState<MealSlot[] | null>(null);
  const [draft, setDraft] = useState<MealDraft | null>(null);
  const [asking, setAsking] = useState(false);
  const [moved, setMoved] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [refusedField, setRefusedField] = useState<{ index: number; text: string } | null>(null);
  const [message, setMessage] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const inFlight = useRef(false);
  const nextKey = useRef(0);
  const moves = useRef(0);
  const refusedInput = useRef<ComponentRef<typeof TextInput>>(null);
  const theme = useTheme();
  useAnnounce(moved, { everywhere: true });

  // Every refusal goes to its field, also when the message did not change.
  useEffect(() => {
    if (refusedField) refusedInput.current?.focus();
  }, [refusedField]);

  useEffect(() => {
    let live = true;
    void readOrSeedMealSlots(foodMealSlots, accountId).then((found) => {
      if (!live) return;
      setFailed(found.ok ? null : found.error);
      if (!found.ok) return;
      setSlots(found.value);
      onSlots(found.value);
    });
    return () => {
      live = false;
    };
  }, [accountId, reloadKey, attempt, onSlots]);

  // Offline the day view already says what it can show; nothing is added here.
  const readError =
    failed && failed.kind !== 'offline' ? (
      <RetryBlock
        text={failed.kind === 'consent_required' ? t('consent.required') : readFailureText(failed)}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    ) : null;
  if (!slots) return readError;
  const show = (next: MealSlot[]) => {
    setSlots(next);
    onSlots(next);
  };
  const fail = (key: W1FoodKey) => setMessage({ tone: 'error', text: tMeals(key) });

  const change = (rows: MealRow[]) => {
    if (!draft) return;
    setDraft({ ...draft, rows });
    setRefusedField(null);
    setMessage(null);
    setMoved(null);
  };
  const move = (from: number, to: number) => {
    if (!draft) return;
    const rows = [...draft.rows];
    rows.splice(to, 0, ...rows.splice(from, 1));
    change(rows);
    const text = tMeals('food.meals.moved', { from: String(from + 1), to: String(to + 1), total: String(rows.length) });
    // Two moves can read the same; the trailing space on every other one makes the second be said too.
    moves.current += 1;
    setMoved(moves.current % 2 ? text : `${text}\u00a0`);
  };
  const refuse = (index: number, code: string) => {
    const key = code === 'too_long' ? 'food.meals.renameTooLong' : 'food.meals.renameRequired';
    setRefusedField({ index, text: tMeals(key) });
    fail(key);
  };

  const submit = (): void => {
    if (!draft || inFlight.current) return;
    setMessage(null);
    setRefusedField(null);
    const problem = mealRowProblem(draft.rows);
    if (problem) return refuse(problem.index, problem.code);
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    if (removedMeals(draft).length > 0) return setAsking(true);
    void save(draft);
  };

  const save = async (sent: MealDraft): Promise<void> => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    const input = mealSlotsInput(sent);
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_meal_slots', accountId, 'rename'),
      input,
      (operationId) => foodMealSlots.saveMealSlots(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setSaving(false);
    if (done.ok) {
      show(done.value.slots);
      setDraft(null);
      return setMessage({ tone: 'info', text: tMeals('food.meals.renameSaved') });
    }
    const error = done.error;
    if (error.kind === 'invalid' && 'index' in error && error.index !== undefined) {
      // The server counts from 1.
      return refuse(error.index - 1, error.code);
    }
    if (error.kind === 'stale_revision') {
      show(error.current);
      setDraft(mealDraft(error.current));
      return fail('food.meals.renameStale');
    }
    setMessage({ tone: 'error', text: t(commandMessage(error)) });
  };

  return (
    <>
      <AppText accessibilityRole="header">{tMeals('food.meals.renameHeading')}</AppText>
      <AppText>{slots.map((slot) => slot.label).join(' · ')}</AppText>
      {draft ? (
        <>
          <AppText color="muted">{tMeals('food.meals.orderHint')}</AppText>
          {draft.rows.map((row, i) => {
            const n = String(i + 1);
            const named = (action: string) => tMeals('food.meals.named', { action, n });
            return (
              <View key={row.key} style={{ gap: theme.spacing.space2 }}>
                <TextField
                  label={tMeals('food.meals.renameField', { n })}
                  value={row.label}
                  editable={!saving}
                  autoFocus={row.id === undefined}
                  onChangeText={(label) => change(draft.rows.map((old) => (old === row ? { ...old, label } : old)))}
                  {...(refusedField?.index === i ? { errorText: refusedField.text, ref: refusedInput } : {})}
                />
                <Row>
                  <TextButton
                    label={tMeals('food.meals.moveUp')}
                    accessibilityLabel={named(tMeals('food.meals.moveUp'))}
                    disabled={saving || i === 0}
                    onPress={() => move(i, i - 1)}
                  />
                  <TextButton
                    label={tMeals('food.meals.moveDown')}
                    accessibilityLabel={named(tMeals('food.meals.moveDown'))}
                    disabled={saving || i === draft.rows.length - 1}
                    onPress={() => move(i, i + 1)}
                  />
                  {/* The set is never empty, so the last meal stays. */}
                  <TextButton
                    label={tMeals('food.meals.remove')}
                    accessibilityLabel={named(tMeals('food.meals.remove'))}
                    tone="danger"
                    disabled={saving || draft.rows.length === 1}
                    onPress={() => change(draft.rows.filter((old) => old !== row))}
                  />
                </Row>
              </View>
            );
          })}
          <Button
            variant="secondary"
            icon="plus"
            label={tMeals('food.meals.add')}
            disabled={saving}
            onPress={() =>
              draft.rows.length >= MAX_MEAL_SLOTS
                ? fail('food.meals.tooMany')
                : change([...draft.rows, { key: `new-${nextKey.current++}`, label: '' }])
            }
          />
          <Button variant="secondary" label={tMeals('food.meals.renameSave')} disabled={saving} onPress={submit} />
          <Button
            variant="secondary"
            label={t('action.cancel')}
            disabled={saving}
            onPress={() => {
              setDraft(null);
              setRefusedField(null);
              setMessage(null);
            }}
          />
        </>
      ) : (
        <Button
          variant="secondary"
          label={tMeals('food.meals.rename')}
          onPress={() => {
            setMessage(null);
            setDraft(mealDraft(slots));
          }}
        />
      )}
      <ConfirmDialog
        open={asking}
        title={tMeals('food.meals.removeTitle', {
          names: draft
            ? removedMeals(draft)
                .map((slot) => `„${slot.label}”`)
                .join(', ')
            : '',
        })}
        body={tMeals('food.meals.removeBody')}
        confirmLabel={tMeals('food.meals.removeConfirm')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setAsking(false);
          if (draft) void save(draft);
        }}
        onCancel={() => setAsking(false)}
      />
      {readError}
      {message ? <StatusBanner tone={message.tone} message={message.text} /> : null}
    </>
  );
}
