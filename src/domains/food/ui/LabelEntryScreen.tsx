// SCR-012 Label entry (F-014; F-032 copy, F-033 replace; screens.md): the label's energy value, unit, basis and
// preparation state, and the portion; the portion energy is shown at once (BR-007) and saved unrounded (BR-006, BR-009)
// on the journal date (D-306). No unit, basis or measure is preselected (D-301, D-304); the preparation state defaults
// to "not stated on label" (D-305). The four modes share one form: new, edit (C-FO-02), copy (C-FO-12, D-340) and
// replace an energy-only entry (C-FO-05, BR-013).
import { useEffect, useRef, useState, type ComponentType, type ReactElement } from 'react';
import { t, type MessageKey } from '../../../platform/i18n/index.ts';
import {
  Button,
  Checkbox,
  ChoiceGroup,
  ConfirmDialog,
  ConflictPanel,
  EmptyState,
  LoadingState,
  NumberField,
  SaveStatus,
  TextField,
  useToast,
} from '../../../ui-kit/index.ts';
import type { OperationId, Uuid } from '../../../shared/ids.ts';
import type { CivilDate } from '../../../shared/time.ts';
import {
  BASIS_MEASURE,
  computePortionEnergy,
  draftFromEntry,
  prefillCopy,
  NUTRIENT_KEYS,
  readDecimal,
  validateFoodEntryInput,
  type LabelEntryDraft,
  type NutrientKey,
} from '../model/index.ts';
import type {
  Basis,
  EnergyUnit,
  FoodEntry,
  FoodField,
  LabelEntryInput,
  PortionMeasure,
  PreparationState,
} from '../model/types.ts';
import {
  afterDialogClosed,
  BASIS_KEY,
  dateOr,
  elapsedSince,
  energyText,
  MEASURE_KEY,
  portionMessage,
  PREP_KEY,
  shortDate,
  UNIT_KEY,
  valueMessage,
  type FoodContext,
} from './shared.ts';
import { FoodBack } from './FoodBack.tsx';
import { EnergyOnlyScreen } from './EnergyOnlyScreen.tsx';
import type { NutrientFieldsProps } from './NutrientFields.tsx';
import { pendingKey } from '../../../platform/commands/index.ts';
import { useSave } from './use-save.ts';
import './food.css';

export type LabelEntryMode =
  | { kind: 'new'; date: CivilDate | null }
  | { kind: 'edit'; entryId: Uuid }
  | { kind: 'copy'; sourceId: Uuid }
  | { kind: 'replace'; sourceId: Uuid; date: CivilDate | null };

export interface LabelEntryScreenProps extends FoodContext {
  mode: LabelEntryMode;
  /** The optional nutrient fields (F-094), passed only when the feature is enabled (ADR-015). */
  NutrientsSlot?: ComponentType<NutrientFieldsProps> | undefined;
}

const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];
const BASES: ReadonlyArray<Basis> = ['per_100_g', 'per_100_ml', 'per_serving'];
const PREPS: ReadonlyArray<PreparationState> = ['not_stated', 'as_sold', 'prepared'];
const MEASURES: ReadonlyArray<PortionMeasure> = ['g', 'mL', 'serving'];

const TITLE: Record<LabelEntryMode['kind'], MessageKey> = {
  new: 'food.form.title.new',
  edit: 'food.form.title.edit',
  copy: 'food.form.title.copy',
  replace: 'food.form.title.new',
};

function emptyDraft(date: CivilDate, zone: string): LabelEntryDraft {
  return {
    route: 'manual',
    foodName: '',
    labelEnergyValue: '',
    energyUnit: null,
    basis: null,
    preparationState: 'not_stated',
    weighedPrepared: false,
    portionQuantity: '',
    portionMeasure: null,
    journalDate: date,
    entryZone: zone,
    copiedFrom: null,
  };
}

type Source =
  { kind: 'none' } | { kind: 'loading' } | { kind: 'missing'; offline: boolean } | { kind: 'ready'; entry: FoodEntry };

const isNutrient = (field: FoodField): field is NutrientKey => (NUTRIENT_KEYS as ReadonlyArray<string>).includes(field);

/** Field → message for the problems of the current draft (screens.md SCR-012 Validation). */
function problemsOf(draft: LabelEntryDraft): Partial<Record<FoodField, MessageKey>> {
  const checked = validateFoodEntryInput(draft);
  if (checked.ok) return {};
  const out: Partial<Record<FoodField, MessageKey>> = {};
  for (const problem of checked.error) {
    if (out[problem.field]) continue;
    out[problem.field] =
      problem.field === 'labelEnergyValue'
        ? valueMessage(draft.labelEnergyValue)
        : problem.field === 'portionQuantity'
          ? portionMessage(draft.portionQuantity, problem.code, draft.basis)
          : problem.field === 'energyUnit'
            ? 'food.form.unitRequired'
            : problem.field === 'basis'
              ? 'food.form.basisRequired'
              : problem.field === 'preparationState'
                ? 'food.form.needPrepared'
                : isNutrient(problem.field)
                  ? 'food.nutrient.invalid'
                  : 'error.generic';
  }
  return out;
}

// The basis comes first: a new form has none (D-301), and the blocked Save names and focuses it (UIAC-SCR012-02).
const ORDER: ReadonlyArray<FoodField> = [
  'basis',
  'labelEnergyValue',
  'energyUnit',
  'preparationState',
  'portionQuantity',
  'journalDate',
  'entryZone',
  ...NUTRIENT_KEYS,
];

export function LabelEntryScreen(props: LabelEntryScreenProps): ReactElement {
  const { data, accountId, nav, mode, today, zone, online } = props;
  const toast = useToast();
  // The form's opening time on the device (AC-F014-07), taken once after mount.
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);
  const initialDate = (mode.kind === 'new' || mode.kind === 'replace' ? mode.date : null) ?? today;
  const [draft, setDraft] = useState<LabelEntryDraft>(() => emptyDraft(initialDate, zone));
  const [source, setSource] = useState<Source>(mode.kind === 'new' ? { kind: 'none' } : { kind: 'loading' });
  const [copiedFromDate, setCopiedFromDate] = useState<CivilDate | null>(null);
  const [sourceDeleted, setSourceDeleted] = useState(false);
  const [touched, setTouched] = useState<ReadonlySet<FoodField>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [leave, setLeave] = useState<'discard' | 'unconfirmed' | null>(null);
  const [blockedNotice, setBlockedNotice] = useState<MessageKey | null>(null);
  const fieldRefs = useRef<Partial<Record<FoodField, HTMLDivElement | null>>>({});

  const sourceId = mode.kind === 'edit' ? mode.entryId : mode.kind === 'new' ? null : mode.sourceId;

  useEffect(() => {
    document.title = `${t(TITLE[mode.kind])} · ${t('shell.wordmark')}`;
  }, [mode.kind]);

  useEffect(() => {
    if (sourceId === null) return;
    let live = true;
    void data.getFoodEntry({ entryId: sourceId, accountId }).then((found) => {
      if (!live) return;
      if (!found.ok) {
        setSource({ kind: 'missing', offline: found.error.kind === 'offline' });
        return;
      }
      const entry = found.value;
      setSource({ kind: 'ready', entry });
      if (mode.kind === 'edit') setDraft(draftFromEntry(entry));
      if (mode.kind === 'copy') {
        const copy = prefillCopy(entry, today);
        // BR-014 exception: a deleted source keeps the copied values and clears the link (T-125).
        const deleted = entry.deletedAt !== null;
        setSourceDeleted(deleted);
        setCopiedFromDate(copy.copiedFromDate);
        setDraft({ ...copy.draft, entryZone: zone, copiedFrom: deleted ? null : copy.draft.copiedFrom });
      }
      if (mode.kind === 'replace' && mode.date === null) setDraft((d) => ({ ...d, journalDate: entry.journalDate }));
    });
    return () => {
      live = false;
    };
    // The source is read once per screen (the mode does not change while mounted).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, sourceId]);

  const cycle = useSave<FoodEntry>((saved) => {
    setDirty(false);
    nav.go(nav.day(saved.journalDate), { replace: true });
    // After the route change, so the toast is not dismissed by it (CMP-015 dismisses on route change).
    setTimeout(() => toast.show({ tone: 'ok', text: t('food.saved') }), 0);
  });

  const problems = problemsOf(draft);
  const firstProblem = ORDER.find((field) => problems[field]);
  const shown = (field: FoodField): string | undefined => {
    const key = problems[field];
    return key && (showAll || touched.has(field)) ? t(key) : undefined;
  };
  const touch = (field: FoodField) => setTouched((prev) => new Set(prev).add(field));
  const update = (next: Partial<LabelEntryDraft>) => {
    setDirty(true);
    setBlockedNotice(null);
    setDraft((d) => ({ ...d, ...next }));
  };

  const energy = computePortionEnergy({
    labelEnergyValue: readDecimal(draft.labelEnergyValue),
    basis: draft.basis,
    portionQuantity: readDecimal(draft.portionQuantity),
  });
  const measureOk =
    draft.basis === null || draft.portionMeasure === null || draft.portionMeasure === BASIS_MEASURE[draft.basis];
  const preview =
    energy.ok && draft.energyUnit !== null && measureOk && !problems.preparationState
      ? energyText(energy.value, draft.energyUnit)
      : null;

  const locked = cycle.locked || source.kind === 'loading';

  const onSave = () => {
    if (!online) {
      // D-345: nothing is sent or stored; the values stay (AC-F017-08).
      setBlockedNotice('error.offlineWrite');
      return;
    }
    const elapsed = mode.kind === 'edit' ? {} : { elapsedMs: elapsedSince(openedAt.current) };
    const checked = validateFoodEntryInput(draft, elapsed);
    if (!checked.ok || checked.value.route === 'energy_only') return;
    const input: LabelEntryInput = checked.value;
    const opts = (operationId: OperationId) => ({ operationId, accountId });
    if (mode.kind === 'edit' && source.kind === 'ready') {
      const base = cycle.conflict?.revision ?? source.entry.revision;
      const revise = { entryId: source.entry.id, baseRevision: base, input };
      cycle.save((id) => data.reviseFoodEntry(revise, opts(id)), {
        key: pendingKey(accountId, 'food_revise_entry', source.entry.id),
        payload: revise,
      });
    } else if (mode.kind === 'replace' && source.kind === 'ready') {
      const replace = { entryId: source.entry.id, baseRevision: source.entry.revision, input };
      cycle.save(
        async (id) => {
          const done = await data.replaceEnergyOnlyEntry(replace, opts(id));
          return done.ok ? { ok: true, value: done.value.replacement } : done;
        },
        { key: pendingKey(accountId, 'food_replace_energy_only', source.entry.id), payload: replace },
      );
    } else {
      cycle.save((id) => data.saveFoodEntry(input, opts(id)), {
        key: pendingKey(accountId, 'food_save_entry', 'new'),
        payload: input,
      });
    }
  };

  const onBlocked = () => {
    setShowAll(true);
    if (!firstProblem) return;
    setBlockedNotice(problems[firstProblem] ?? null);
    const wrapper = fieldRefs.current[firstProblem];
    const target =
      wrapper?.querySelector<HTMLElement>('input[tabindex="0"]') ?? wrapper?.querySelector<HTMLElement>('input');
    target?.focus();
  };

  const back = () => {
    const parent = nav.day(dateOr(draft.journalDate, today));
    if (cycle.state.kind === 'unconfirmed') setLeave('unconfirmed');
    else if (dirty) setLeave('discard');
    else nav.back(parent);
  };

  const measure = draft.portionMeasure ?? (draft.basis ? BASIS_MEASURE[draft.basis] : null);
  const copiedMarker =
    mode.kind === 'copy' && copiedFromDate ? (
      <p className="food__marker">{t('food.form.copiedFrom', { date: shortDate(copiedFromDate, today) })}</p>
    ) : null;
  const blockedReason = firstProblem ? t(problems[firstProblem] ?? 'error.generic') : undefined;
  const sourceMissing = source.kind === 'missing';

  if (mode.kind === 'edit' && source.kind === 'ready' && source.entry.route === 'energy_only') {
    // An energy-only entry is edited in its own form (F-033; the label form has no whole-portion route).
    return <EnergyOnlyScreen {...props} date={null} entry={source.entry} />;
  }

  return (
    <div className="screen food food--form">
      <FoodBack onPress={back} />
      <h1 tabIndex={-1} className="screen__title">
        {t(TITLE[mode.kind])}
      </h1>
      {mode.kind === 'replace' && source.kind === 'ready' ? (
        <p className="food__notice">{t('food.form.replaces', { date: shortDate(source.entry.journalDate, today) })}</p>
      ) : null}
      {sourceDeleted ? <p className="food__notice">{t('food.form.sourceDeleted')}</p> : null}
      {sourceMissing ? (
        <EmptyState
          text={t(source.offline ? 'food.day.offlineNotLoaded' : 'food.detail.missing')}
          action={
            <a className="btn btn--secondary" href={nav.href(nav.day(dateOr(draft.journalDate, today)))}>
              <span className="btn__label">{t('food.day.title')}</span>
            </a>
          }
        />
      ) : null}
      {source.kind === 'loading' ? <LoadingState rows={4} /> : null}
      {cycle.conflict ? (
        <div>
          <ConflictPanel
            current={energyText(cycle.conflict.energyValue, cycle.conflict.energyUnit)}
            mine={preview ?? ''}
            onReapply={() => onSave()}
            onDrop={() => {
              if (cycle.conflict) setDraft(draftFromEntry(cycle.conflict));
              cycle.clearConflict();
            }}
          />
        </div>
      ) : null}
      {!sourceMissing && source.kind !== 'loading' ? (
        <form
          className="food"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <TextField
            label={t('food.form.name')}
            value={draft.foodName}
            readOnly={locked}
            onChange={(foodName) => update({ foodName })}
          />
          <div className="food__row food__row--split">
            <div
              ref={(el) => {
                fieldRefs.current.labelEnergyValue = el;
              }}
            >
              <NumberField
                id="food-value"
                label={t('food.form.value')}
                value={draft.labelEnergyValue}
                onChange={(labelEnergyValue) => !locked && update({ labelEnergyValue })}
                onBlur={() => touch('labelEnergyValue')}
                {...(shown('labelEnergyValue') ? { error: shown('labelEnergyValue') as string } : {})}
              />
            </div>
            <div
              ref={(el) => {
                fieldRefs.current.energyUnit = el;
              }}
            >
              <ChoiceGroup
                legend={t('food.form.unit')}
                value={draft.energyUnit}
                options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
                onChange={(energyUnit) => !locked && update({ energyUnit })}
                {...(shown('energyUnit') ? { error: shown('energyUnit') as string } : {})}
              />
            </div>
          </div>
          <div
            ref={(el) => {
              fieldRefs.current.basis = el;
            }}
          >
            <ChoiceGroup
              legend={t('food.form.basis')}
              appearance="radios"
              value={draft.basis}
              options={BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
              onChange={(basis) => !locked && update({ basis })}
              {...(shown('basis') ? { error: shown('basis') as string } : {})}
            />
          </div>
          <div
            ref={(el) => {
              fieldRefs.current.preparationState = el;
            }}
          >
            <ChoiceGroup
              legend={t('food.form.prep')}
              appearance="radios"
              value={draft.preparationState}
              options={PREPS.map((p) => ({ value: p, label: t(PREP_KEY[p]) }))}
              onChange={(preparationState) =>
                !locked &&
                update({ preparationState, weighedPrepared: preparationState === 'as_sold' && draft.weighedPrepared })
              }
            />
            {copiedMarker}
          </div>
          <div
            className="food__row food__row--split"
            ref={(el) => {
              fieldRefs.current.portionQuantity = el;
            }}
          >
            <NumberField
              id="food-portion"
              label={t('food.form.portion')}
              value={draft.portionQuantity}
              hint={t('food.form.sameState')}
              onChange={(portionQuantity) => !locked && update({ portionQuantity })}
              onBlur={() => touch('portionQuantity')}
              {...(shown('portionQuantity') ? { error: shown('portionQuantity') as string } : {})}
            />
            <ChoiceGroup
              legend={t('food.form.measure')}
              value={measure}
              options={MEASURES.map((m) => ({ value: m, label: t(MEASURE_KEY[m]) }))}
              onChange={(portionMeasure) => !locked && update({ portionMeasure })}
            />
          </div>
          {copiedMarker}
          {draft.preparationState === 'as_sold' ? (
            <Checkbox
              label={t('food.form.weighedPrepared')}
              checked={draft.weighedPrepared}
              onChange={(weighedPrepared) => !locked && update({ weighedPrepared })}
              {...(problems.preparationState ? { error: t(problems.preparationState) } : {})}
            />
          ) : null}
          <div className="food__preview">
            <span id="food-preview-label">{t('food.form.preview')}</span>
            <output
              htmlFor="food-value food-portion"
              aria-labelledby="food-preview-label"
              aria-live="polite"
              className="food__energy"
            >
              {preview ?? t('food.form.previewEmpty')}
            </output>
          </div>
          {props.NutrientsSlot ? (
            <props.NutrientsSlot
              value={draft.nutrients ?? {}}
              onChange={(nutrients) => update({ nutrients })}
              errors={Object.fromEntries(NUTRIENT_KEYS.flatMap((key) => (problems[key] ? [[key, problems[key]]] : [])))}
              readOnly={locked}
            />
          ) : null}
          <div
            ref={(el) => {
              fieldRefs.current.journalDate = el;
            }}
          >
            <TextField
              label={t('food.form.date')}
              type="date"
              value={draft.journalDate}
              readOnly={locked}
              onChange={(journalDate) => update({ journalDate })}
            />
          </div>
          <SaveStatus state={cycle.state} />
          {blockedNotice ? (
            <p role="alert" className="field__error">
              {t(blockedNotice)}
            </p>
          ) : null}
          <Button
            variant="primary"
            busy={cycle.state.kind === 'saving'}
            onPress={onSave}
            onBlockedPress={onBlocked}
            {...(blockedReason !== undefined
              ? { blockedReason }
              : cycle.locked
                ? { blockedReason: t('state.unconfirmed') }
                : {})}
          >
            {t(mode.kind === 'edit' ? 'action.saveChanges' : 'food.form.save')}
          </Button>
        </form>
      ) : null}
      <ConfirmDialog
        open={leave === 'discard'}
        title={t('food.form.discard.title')}
        confirmLabel={t('food.form.discard')}
        cancelLabel={t('food.form.keepEditing')}
        tone="danger"
        onConfirm={() => {
          setLeave(null);
          afterDialogClosed(() => nav.back(nav.day(dateOr(draft.journalDate, today))));
        }}
        onCancel={() => setLeave(null)}
      />
      <ConfirmDialog
        open={leave === 'unconfirmed'}
        title={t('food.form.leaveUnconfirmed')}
        confirmLabel={t('food.form.checkDay')}
        cancelLabel={t('food.form.stay')}
        tone="neutral"
        onConfirm={() => {
          setLeave(null);
          afterDialogClosed(() => nav.go(nav.day(dateOr(draft.journalDate, today)), { replace: true }));
        }}
        onCancel={() => setLeave(null)}
      />
    </div>
  );
}
