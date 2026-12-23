// SCR-117 Describe a meal (Task 265, PT-517; F-043): a free description, one proposed line per matched word, a choice of
// product and a portion typed by the person, a review step and only then the save, one `food_save_entry` per line with
// its own operation id. The description stays in memory: no URL, storage or log (QG-05). An unknown value reads
// "necunoscut" (BR-008) and no quantity is filled in.
import { useEffect, useRef, useState, type ComponentType, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { t, type MessageKey } from '@reps/i18n';
import { tDescribe, type DescribeKey } from '@reps/i18n/describe';
import { tSlot } from '@reps/i18n/w4food';
import type { Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import {
  chooseProduct,
  confirmLines,
  computePortionEnergy,
  DESCRIPTION_MAX_LENGTH,
  entryDetails,
  manualLine,
  needsProduct,
  proposedLines,
  readDecimal,
  type ConfirmedLine,
  type DraftLine,
  type EntryDetailsDraft,
  type LabelEntryDraft,
  type TextMatcher,
  type TextMatchError,
} from '@reps/domain-food';
import { Button, ChoiceGroup, NumberField, TextField, useToast } from '../../../ui-kit/index.ts';
import type { EntryDetailsFieldsProps } from './EntryDetailsFields.tsx';
import { useFormLeave } from './form-leave.tsx';
import { problemsOf } from './LabelEntryScreen.tsx';
import {
  BASIS_KEY,
  commandMessage,
  decimalText,
  energyText,
  MEASURE_KEY,
  UNIT_KEY,
  type FoodContext,
} from './shared.ts';
import './food.css';

export interface DescribeMealScreenProps extends FoodContext {
  matcher: TextMatcher;
  /** The date and meal of the add screen the person came from. */
  date: CivilDate;
  mealSlotId: Uuid | null;
  /** The meal and time fields (Task 204), passed only when enabled. */
  DetailsSlot?: ComponentType<EntryDetailsFieldsProps> | undefined;
}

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

export function DescribeMealScreen(props: DescribeMealScreenProps): ReactElement {
  const { matcher, data, accountId, nav, today, zone, online, DetailsSlot } = props;
  const toast = useToast();
  const [description, setDescription] = useState('');
  const [date, setDate] = useState<string>(props.date);
  const [details, setDetails] = useState<EntryDetailsDraft>({ mealSlotId: props.mealSlotId, time: '' });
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
  const newest = useRef(0);
  const live = useRef(true);
  const inFlight = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const stepRef = useRef<HTMLHeadingElement>(null);
  // Raised when the pressed control goes away: the step's heading takes the focus after the render.
  const [refocus, setRefocus] = useState(0);
  const locked = save.kind === 'saving' || save.kind === 'unconfirmed';

  useEffect(() => {
    document.title = `${tDescribe('food.describe.title')} · ${t('shell.wordmark')}`;
  }, []);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    if (refocus > 0) (stepRef.current ?? headingRef.current)?.focus();
  }, [refocus]);

  const { back, dialogs } = useFormLeave({
    nav,
    journalDate: date,
    today,
    unconfirmed: save.kind === 'unconfirmed',
    dirty: description !== '' || (lines?.length ?? 0) > 0,
  });

  const dayDate = (): CivilDate => {
    const parsed = parseCivilDate(date);
    return parsed.ok ? parsed.value : props.date;
  };

  const match = async () => {
    const run = ++newest.current;
    setMatching(true);
    setMatchError(null);
    const found = await matcher.matchFoodText(description);
    if (!live.current || run !== newest.current) return;
    setMatching(false);
    if (!found.ok) return setMatchError(matchMessage(found.error));
    setLines(proposedLines(found.value, run, dayDate(), zone));
    setUnmatched(found.value.unmatched);
    setShowProblems(false);
    setSave({ kind: 'idle' });
    setRefocus((n) => n + 1);
  };

  const change = (key: string, next: (line: DraftLine) => DraftLine) =>
    setLines((all) => (all ?? []).map((line) => (line.key === key ? next(line) : line)));
  const update = (key: string, values: Partial<LabelEntryDraft>) =>
    change(key, (line) => ({ ...line, draft: { ...line.draft, ...values } }));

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
    setRefocus((n) => n + 1);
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
        (operationId) => data.saveFoodEntry(input, { operationId, accountId }),
      );
      if (!live.current) return;
      if (!result.ok) {
        inFlight.current = false;
        // The saved lines are gone from both lists, so nothing is sent twice.
        setReview(review.slice(index));
        if (result.error.kind === 'unconfirmed') return setSave({ kind: 'unconfirmed' });
        setReview(null);
        setRefocus((n) => n + 1);
        return setSave({ kind: 'error', key: commandMessage(result.error) });
      }
      saved += 1;
      setSavedCount(saved);
      setLines((all) => (all ?? []).filter((line) => line.key !== key));
    }
    inFlight.current = false;
    nav.go(nav.day(dayDate()), { replace: true });
    // After the route change, so the toast is not dismissed by it (CMP-015 dismisses on route change).
    setTimeout(() => toast.show({ tone: 'ok', text: t('food.saved') }), 0);
  };

  const nameOf = (line: ConfirmedLine) => line.input.foodName ?? t('food.entry.unnamed');

  return (
    <div className="screen food food--form">
      <button type="button" className="btn btn--text back" onClick={back}>
        <span className="btn__label">{t('action.back')}</span>
      </button>
      <h1 ref={headingRef} tabIndex={-1} className="screen__title">
        {tDescribe('food.describe.title')}
      </h1>
      {savedCount > 0 ? <p role="status">{tDescribe('food.describe.partial', { saved: String(savedCount) })}</p> : null}
      {review ? (
        <>
          <h2 ref={stepRef} tabIndex={-1} className="food__section-title">
            {tDescribe('food.describe.confirmTitle')}
          </h2>
          <ul className="food__list">
            {review.map((line) => {
              const { input } = line;
              const energy = computePortionEnergy(input);
              return (
                <li key={line.key}>
                  <span>{nameOf(line)}</span>
                  <span className="food__meta">
                    {[
                      `${decimalText(input.portionQuantity)} ${t(MEASURE_KEY[input.portionMeasure])}`,
                      energy.ok ? energyText(energy.value, input.energyUnit) : t('nutrient.unknown'),
                    ].join(' · ')}
                  </span>
                </li>
              );
            })}
          </ul>
          {save.kind === 'saving' ? <p role="status">{t('state.saving')}</p> : null}
          {save.kind === 'unconfirmed' ? <p role="alert">{t('food.form.unconfirmed')}</p> : null}
          {save.kind === 'error' ? (
            <p role="alert" className="field__error">
              {t(save.key)}
            </p>
          ) : null}
          <Button variant="primary" busy={save.kind === 'saving'} onPress={() => void confirm()}>
            {save.kind === 'unconfirmed' ? t('action.retry') : tDescribe('food.describe.confirm')}
          </Button>
          {locked ? null : (
            <Button
              variant="secondary"
              onPress={() => {
                setReview(null);
                setRefocus((n) => n + 1);
              }}
            >
              {tDescribe('food.describe.edit')}
            </Button>
          )}
        </>
      ) : (
        <form className="food" noValidate onSubmit={(event) => event.preventDefault()}>
          <TextField
            label={tDescribe('food.describe.label')}
            hint={tDescribe('food.describe.hint')}
            value={description}
            onChange={(value) => {
              setDescription(value.slice(0, DESCRIPTION_MAX_LENGTH));
              setMatchError(null);
            }}
            {...(matchError ? { error: matchError } : {})}
          />
          <Button variant="secondary" busy={matching} onPress={() => void match()}>
            {tDescribe(lines ? 'food.describe.again' : 'food.describe.submit')}
          </Button>
          {lines ? (
            <>
              <h2 ref={stepRef} tabIndex={-1} className="food__section-title">
                {tDescribe('food.describe.lines')}
              </h2>
              {save.kind === 'error' ? (
                <p role="alert" className="field__error">
                  {t(save.key)}
                </p>
              ) : null}
              {lines.length === 0 ? <p>{tDescribe('food.describe.none')}</p> : null}
              {lines.map((line) => (
                <Line
                  key={line.key}
                  line={line}
                  showProblems={showProblems}
                  date={date}
                  onChoose={(id) => {
                    const product = line.candidates.find((found) => found.id === id);
                    if (product) change(line.key, (current) => chooseProduct(current, product));
                  }}
                  onChange={(values) => update(line.key, values)}
                  onRemove={() => {
                    setLines((all) => (all ?? []).filter((other) => other.key !== line.key));
                    setRefocus((n) => n + 1);
                  }}
                />
              ))}
              {unmatched.length > 0 ? (
                <>
                  <h2 className="food__section-title">{tDescribe('food.describe.unmatched')}</h2>
                  <ul className="food__list">
                    {unmatched.map((word) => (
                      <li key={word}>
                        <Button
                          variant="text"
                          onPress={() => {
                            setLines((all) => [...(all ?? []), manualLine(word, newest.current, dayDate(), zone)]);
                            setUnmatched((all) => all.filter((other) => other !== word));
                            setRefocus((n) => n + 1);
                          }}
                        >
                          {tDescribe('food.describe.addManual', { word })}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              <TextField label={t('food.form.date')} type="date" value={date} onChange={setDate} />
              {DetailsSlot ? (
                <DetailsSlot
                  accountId={accountId}
                  online={online}
                  value={details}
                  onChange={(next) => {
                    setTimeError(undefined);
                    setDetails(next);
                  }}
                  readOnly={false}
                  timeError={timeError}
                />
              ) : null}
              {showProblems && !confirmLines(lines, date).ok ? (
                <p role="alert" className="field__error">
                  {tDescribe('food.describe.fix')}
                </p>
              ) : null}
              {lines.length > 0 ? (
                <Button variant="primary" onPress={toReview}>
                  {tDescribe('food.describe.review')}
                </Button>
              ) : null}
            </>
          ) : null}
        </form>
      )}
      {dialogs}
    </div>
  );
}

function Line(props: {
  line: DraftLine;
  date: string;
  showProblems: boolean;
  onChoose(productId: string): void;
  onChange(values: Partial<LabelEntryDraft>): void;
  onRemove(): void;
}): ReactElement {
  const { line, date, showProblems, onChoose, onChange, onRemove } = props;
  const { draft, product, word, candidates } = line;
  const problems = showProblems && !needsProduct(line) ? problemsOf({ ...draft, journalDate: date }) : {};
  const error = (field: keyof typeof problems): { error: string } | Record<string, never> => {
    const key = problems[field];
    return key ? { error: t(key) } : {};
  };
  const byHand = candidates.length === 0;
  return (
    <fieldset className="food__fields food">
      <legend>{tDescribe('food.describe.line', { word })}</legend>
      {byHand ? null : (
        <ChoiceGroup
          legend={tDescribe('food.describe.product')}
          appearance="radios"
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
          {...(showProblems && needsProduct(line) ? { error: tDescribe('food.describe.chooseProduct') } : {})}
        />
      )}
      {candidates.some((found) => found.source === 'open_food_facts') ? (
        <p className="food__meta">{t('food.catalog.attribution')}</p>
      ) : null}
      {needsProduct(line) ? null : (
        <>
          <TextField
            label={t('food.form.name')}
            value={draft.foodName}
            onChange={(foodName) => onChange({ foodName })}
          />
          <NumberField
            id={'describe-value-' + line.key}
            label={byHand ? t('food.form.value') : tDescribe('food.describe.energy100')}
            value={draft.labelEnergyValue}
            onChange={(labelEnergyValue) => onChange({ labelEnergyValue })}
            {...(product && product.energyKcalPer100g === null && draft.labelEnergyValue === ''
              ? { hint: tDescribe('food.describe.energyUnknown') }
              : {})}
            {...error('labelEnergyValue')}
          />
          {byHand ? (
            <>
              <ChoiceGroup
                legend={t('food.form.unit')}
                value={draft.energyUnit}
                options={(['kcal', 'kJ'] as const).map((value) => ({ value, label: t(UNIT_KEY[value]) }))}
                onChange={(energyUnit) => onChange({ energyUnit })}
                {...error('energyUnit')}
              />
              <ChoiceGroup
                legend={t('food.form.basis')}
                appearance="radios"
                value={draft.basis}
                options={(['per_100_g', 'per_100_ml', 'per_serving'] as const).map((value) => ({
                  value,
                  label: t(BASIS_KEY[value]),
                }))}
                onChange={(basis) => onChange({ basis })}
                {...error('basis')}
              />
            </>
          ) : null}
          <NumberField
            id={'describe-portion-' + line.key}
            label={byHand ? t('food.form.portion') : tDescribe('food.describe.grams')}
            value={draft.portionQuantity}
            onChange={(portionQuantity) => onChange({ portionQuantity })}
            {...error('portionQuantity')}
          />
          <p className="food__meta">{macrosText(line)}</p>
          {readDecimal(draft.labelEnergyValue) === null ? (
            <p className="food__meta">{t('food.catalog.search.noEnergy')}</p>
          ) : null}
        </>
      )}
      <Button variant="secondary" onPress={onRemove}>
        {tDescribe('food.describe.remove', { word })}
      </Button>
    </fieldset>
  );
}
