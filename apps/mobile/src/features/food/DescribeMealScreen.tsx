// SCR-117 Describe a meal on the phone (Task 265, F-043; web: food/ui/DescribeMealScreen.tsx): a free description, one
// proposed line per matched word, a product picked and a portion typed by the person, a review step and only then the
// save, one `food_save_entry` per line with its own operation id. The description stays in memory: no route parameter,
// storage or log (QG-05). An unknown value reads "necunoscut" (BR-008) and no quantity is filled in.
import { t, type MessageKey } from '@reps/i18n';
import { tDescribe, type DescribeKey } from '@reps/i18n/describe';
import { tSlot } from '@reps/i18n/w4food';
import {
  chooseProduct,
  computePortionEnergy,
  confirmLines,
  DESCRIPTION_MAX_LENGTH,
  entryDetails,
  foodData,
  manualLine,
  needsProduct,
  proposedLines,
  readDecimal,
  textMatcher,
  type ConfirmedLine,
  type DraftLine,
  type EntryDetailsDraft,
  type FoodError,
  type LabelEntryDraft,
  type TextMatchError,
} from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, Button, ChoiceGroup, Screen, StatusBanner, TextField } from '@reps/ui-native';
import { useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { FEATURE_F_103 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { foodRoutes } from '../routes.ts';
import { EntryDetailsFields } from './EntryDetailsFields.tsx';
import { problemMessages } from './entry-form.ts';
import {
  BASES,
  BASIS_KEY,
  commandMessage,
  dateOr,
  decimalText,
  energyText,
  MEASURE_KEY,
  UNIT_KEY,
  UNITS,
} from './shared.ts';

const INVALID: Record<'required' | 'too_long' | 'too_many_words', DescribeKey> = {
  required: 'food.describe.required',
  too_long: 'food.describe.tooLong',
  too_many_words: 'food.describe.manyWords',
};

const matchMessage = (error: TextMatchError): string =>
  error.kind === 'invalid'
    ? tDescribe(INVALID[error.code])
    : t(error.kind === 'offline' ? 'error.offlineWrite' : 'error.generic');

type Save = { kind: 'idle' } | { kind: 'saving' } | { kind: 'unconfirmed' } | { kind: 'error'; key: MessageKey };

const grams = (value: string | null): string =>
  value === null ? t('nutrient.unknown') : tDescribe('food.describe.gramsValue', { amount: value });

/** "La 100 g: proteine …": each value of the product, or "necunoscut"; a line typed by hand has none. */
const macrosText = ({ product }: DraftLine): string =>
  tDescribe('food.describe.macros', {
    protein: grams(product?.proteinPer100g ? decimalText(product.proteinPer100g) : null),
    fat: grams(product?.fatPer100g ? decimalText(product.fatPer100g) : null),
    carbs: grams(product?.carbohydratePer100g ? decimalText(product.carbohydratePer100g) : null),
  });

export function DescribeMealScreen({ date: given, mealSlotId }: { date: CivilDate | null; mealSlotId: Uuid | null }) {
  const { accountId, online, today, zone } = useJournalContext();
  const navigation = useNavigation();
  const [description, setDescription] = useState('');
  const [date, setDate] = useState<string>(given ?? today);
  const [details, setDetails] = useState<EntryDetailsDraft>({ mealSlotId, time: '' });
  const [timeError, setTimeError] = useState<string>();
  const [matching, setMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [lines, setLines] = useState<DraftLine[] | null>(null);
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const [showProblems, setShowProblems] = useState(false);
  // The review step: the inputs that "Confirmă" sends, fixed there, so a retry resends the same payload.
  const [review, setReview] = useState<ConfirmedLine[] | null>(null);
  const [save, setSave] = useState<Save>({ kind: 'idle' });
  const [savedCount, setSavedCount] = useState(0);
  // A confirmed exit: the guard comes off in this render, then the effect below navigates.
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const newest = useRef(0);
  const live = useRef(true);
  const inFlight = useRef(false);
  const locked = save.kind === 'saving' || save.kind === 'unconfirmed';
  const dayDate = (): CivilDate => dateOr(date, today);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const guarded = leave === null && (description !== '' || (lines?.length ?? 0) > 0 || save.kind === 'unconfirmed');
  const askToLeave = (proceed: () => void = foodRoutes.back) => {
    if (save.kind === 'unconfirmed') {
      const day = dayDate();
      return Alert.alert(t('food.form.leaveUnconfirmed'), undefined, [
        { text: t('food.form.stay'), style: 'cancel' },
        { text: t('food.form.checkDay'), onPress: () => setLeave(() => () => foodRoutes.day(day)) },
      ]);
    }
    Alert.alert(t('food.form.discard.title'), undefined, [
      { text: t('food.form.keepEditing'), style: 'cancel' },
      { text: t('food.form.discard'), style: 'destructive', onPress: () => setLeave(() => proceed) },
    ]);
  };
  usePreventRemove(guarded, ({ data }) => askToLeave(() => navigation.dispatch(data.action)));
  // Declared after the guard, so the guard is already off when this navigates.
  useEffect(() => leave?.(), [leave]);

  if (accountId === null) return null;

  const match = async () => {
    const run = ++newest.current;
    setMatching(true);
    setMatchError(null);
    const found = await textMatcher.matchFoodText(description);
    if (!live.current || run !== newest.current) return;
    setMatching(false);
    if (!found.ok) return setMatchError(matchMessage(found.error));
    setLines(proposedLines(found.value, run, dayDate(), zone));
    setUnmatched(found.value.unmatched);
    setShowProblems(false);
    setSave({ kind: 'idle' });
  };

  const change = (key: string, next: (line: DraftLine) => DraftLine) =>
    setLines((all) => (all ?? []).map((line) => (line.key === key ? next(line) : line)));

  const toReview = () => {
    const checked = confirmLines(lines ?? [], date);
    if (!checked.ok) return setShowProblems(true);
    const inputs: ConfirmedLine[] = [];
    for (const { key, input } of checked.value) {
      const extra = entryDetails(details, { journalDate: input.journalDate, zone: input.entryZone, saved: null });
      if (!extra.ok) return setTimeError(tSlot('food.entry.time.skipped'));
      inputs.push({ key, input: { ...input, ...extra.value } });
    }
    setSave({ kind: 'idle' });
    setReview(inputs);
  };

  const confirm = async () => {
    if (inFlight.current || !review) return;
    if (!online) return setSave({ kind: 'error', key: 'error.offlineWrite' });
    inFlight.current = true;
    setSave({ kind: 'saving' });
    let saved = savedCount;
    for (const [index, { key, input }] of review.entries()) {
      const result = await runWithPending(
        pendingKey(accountId, 'food_save_entry', `describe:${key}`),
        input,
        (operationId) => foodData.saveFoodEntry(input, { operationId, accountId }),
      );
      if (!live.current) return;
      if (!result.ok) {
        inFlight.current = false;
        // The saved lines are gone from both lists, so nothing is sent twice.
        setReview(review.slice(index));
        if (result.error.kind === 'unconfirmed') return setSave({ kind: 'unconfirmed' });
        setReview(null);
        return setSave({ kind: 'error', key: commandMessage(result.error as CommandError<FoodError>) });
      }
      saved += 1;
      setSavedCount(saved);
      setLines((all) => (all ?? []).filter((line) => line.key !== key));
    }
    inFlight.current = false;
    const day = dayDate();
    setLeave(() => () => foodRoutes.day(day));
  };

  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={guarded ? () => askToLeave() : foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {tDescribe('food.describe.title')}
      </AppText>
      {savedCount > 0 ? (
        <StatusBanner message={tDescribe('food.describe.partial', { saved: String(savedCount) })} />
      ) : null}
      {review ? (
        <>
          <AppText accessibilityRole="header">{tDescribe('food.describe.confirmTitle')}</AppText>
          {review.map(({ key, input }) => {
            const energy = computePortionEnergy(input);
            return (
              <AppText key={key}>
                {[
                  input.foodName ?? t('food.entry.unnamed'),
                  `${decimalText(input.portionQuantity)} ${t(MEASURE_KEY[input.portionMeasure])}`,
                  energy.ok ? energyText(energy.value, input.energyUnit) : t('nutrient.unknown'),
                ].join(' · ')}
              </AppText>
            );
          })}
          {save.kind === 'saving' ? <StatusBanner message={t('state.saving')} /> : null}
          {save.kind === 'unconfirmed' ? <StatusBanner message={t('food.form.unconfirmed')} /> : null}
          {save.kind === 'error' ? <StatusBanner tone="error" message={t(save.key)} /> : null}
          <Button
            label={save.kind === 'unconfirmed' ? t('action.retry') : tDescribe('food.describe.confirm')}
            disabled={save.kind === 'saving'}
            onPress={() => void confirm()}
          />
          {locked ? null : (
            <Button variant="secondary" label={tDescribe('food.describe.edit')} onPress={() => setReview(null)} />
          )}
        </>
      ) : (
        <>
          <TextField
            label={tDescribe('food.describe.label')}
            value={description}
            maxLength={DESCRIPTION_MAX_LENGTH}
            onChangeText={(value) => {
              setDescription(value);
              setMatchError(null);
            }}
            {...(matchError ? { errorText: matchError } : {})}
          />
          <AppText variant="caption" color="muted">
            {tDescribe('food.describe.hint')}
          </AppText>
          <Button
            variant="secondary"
            label={tDescribe(lines ? 'food.describe.again' : 'food.describe.submit')}
            disabled={matching}
            onPress={() => void match()}
          />
          {lines ? (
            <>
              <AppText accessibilityRole="header">{tDescribe('food.describe.lines')}</AppText>
              {save.kind === 'error' ? <StatusBanner tone="error" message={t(save.key)} /> : null}
              {lines.length === 0 ? <AppText color="muted">{tDescribe('food.describe.none')}</AppText> : null}
              {lines.map((line) => (
                <Line
                  key={line.key}
                  line={line}
                  date={date}
                  showProblems={showProblems}
                  onChoose={(id) => {
                    const product = line.candidates.find((found) => found.id === id);
                    if (product) change(line.key, (current) => chooseProduct(current, product));
                  }}
                  onChange={(values) =>
                    change(line.key, (current) => ({ ...current, draft: { ...current.draft, ...values } }))
                  }
                  onRemove={() => setLines((all) => (all ?? []).filter((other) => other.key !== line.key))}
                />
              ))}
              {unmatched.length > 0 ? (
                <>
                  <AppText accessibilityRole="header">{tDescribe('food.describe.unmatched')}</AppText>
                  {unmatched.map((word) => (
                    <Button
                      key={word}
                      variant="secondary"
                      label={tDescribe('food.describe.addManual', { word })}
                      onPress={() => {
                        setLines((all) => [...(all ?? []), manualLine(word, newest.current, dayDate(), zone)]);
                        setUnmatched((all) => all.filter((other) => other !== word));
                      }}
                    />
                  ))}
                </>
              ) : null}
              <DateField label={t('food.form.date')} initial={today} value={date} onChange={setDate} />
              {FEATURE_F_103 ? (
                <EntryDetailsFields
                  accountId={accountId}
                  online={online}
                  value={details}
                  onChange={(next) => {
                    setTimeError(undefined);
                    setDetails(next);
                  }}
                  disabled={false}
                  timeError={timeError}
                />
              ) : null}
              {showProblems && !confirmLines(lines, date).ok ? (
                <StatusBanner tone="error" message={tDescribe('food.describe.fix')} />
              ) : null}
              {lines.length > 0 ? <Button label={tDescribe('food.describe.review')} onPress={toReview} /> : null}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Line({
  line,
  date,
  showProblems,
  onChoose,
  onChange,
  onRemove,
}: {
  line: DraftLine;
  date: string;
  showProblems: boolean;
  onChoose: (productId: string) => void;
  onChange: (values: Partial<LabelEntryDraft>) => void;
  onRemove: () => void;
}) {
  const { draft, product, word, candidates } = line;
  const problems = showProblems && !needsProduct(line) ? problemMessages({ ...draft, journalDate: date }) : {};
  const error = (field: keyof typeof problems): { errorText: string } | Record<string, never> => {
    const key = problems[field];
    return key ? { errorText: t(key) } : {};
  };
  const byHand = candidates.length === 0;
  return (
    <>
      <AppText accessibilityRole="header">{tDescribe('food.describe.line', { word })}</AppText>
      {byHand ? null : (
        <ChoiceGroup
          legend={tDescribe('food.describe.product')}
          value={product?.id ?? null}
          options={candidates.map((found) => ({
            value: found.id,
            label: [
              found.name,
              found.energyKcalPer100g === null
                ? t('food.catalog.search.noEnergy')
                : t('food.catalog.search.perHundred', { energy: energyText(found.energyKcalPer100g, 'kcal') }),
              t(`food.catalog.source.${found.source}`),
            ].join(' · '),
          }))}
          onChange={onChoose}
          {...(showProblems && needsProduct(line) ? { errorText: tDescribe('food.describe.chooseProduct') } : {})}
        />
      )}
      {candidates.some((found) => found.source === 'open_food_facts') ? (
        <AppText variant="caption" color="muted">
          {t('food.catalog.attribution')}
        </AppText>
      ) : null}
      {needsProduct(line) ? null : (
        <>
          <TextField
            label={t('food.form.name')}
            value={draft.foodName}
            onChangeText={(foodName) => onChange({ foodName })}
          />
          <TextField
            label={byHand ? t('food.form.value') : tDescribe('food.describe.energy100')}
            value={draft.labelEnergyValue}
            keyboardType="decimal-pad"
            onChangeText={(labelEnergyValue) => onChange({ labelEnergyValue })}
            {...error('labelEnergyValue')}
          />
          {product && product.energyKcalPer100g === null && draft.labelEnergyValue === '' ? (
            <AppText variant="caption" color="muted">
              {tDescribe('food.describe.energyUnknown')}
            </AppText>
          ) : null}
          {byHand ? (
            <>
              <ChoiceGroup
                legend={t('food.form.unit')}
                value={draft.energyUnit}
                options={UNITS.map((value) => ({ value, label: t(UNIT_KEY[value]) }))}
                onChange={(energyUnit) => onChange({ energyUnit })}
                {...error('energyUnit')}
              />
              <ChoiceGroup
                legend={t('food.form.basis')}
                value={draft.basis}
                options={BASES.map((value) => ({ value, label: t(BASIS_KEY[value]) }))}
                onChange={(basis) => onChange({ basis })}
                {...error('basis')}
              />
            </>
          ) : null}
          <TextField
            label={byHand ? t('food.form.portion') : tDescribe('food.describe.grams')}
            value={draft.portionQuantity}
            keyboardType="decimal-pad"
            onChangeText={(portionQuantity) => onChange({ portionQuantity })}
            {...error('portionQuantity')}
          />
          <AppText variant="caption" color="muted">
            {macrosText(line)}
          </AppText>
          {readDecimal(draft.labelEnergyValue) === null ? (
            <AppText variant="caption" color="muted">
              {t('food.catalog.search.noEnergy')}
            </AppText>
          ) : null}
        </>
      )}
      <Button variant="secondary" label={tDescribe('food.describe.remove', { word })} onPress={onRemove} />
    </>
  );
}
