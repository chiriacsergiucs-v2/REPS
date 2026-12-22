// The fields of a goal (F-093), shared by the person's own goal (GoalsScreen) and a trainer's (TrainerGoalForm): energy and
// its unit, optional protein, carbohydrate and fat in grams and a start date. Nothing is suggested or prefilled.
import type { EnergyUnit } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { ChoiceGroup, TextField } from '@reps/ui-native';
import { DateField } from '../DateField.tsx';
import { UNIT_KEY, UNITS } from './shared.ts';

export type GoalDraft = {
  energy: string;
  unit: EnergyUnit | null;
  proteinG: string;
  fatG: string;
  carbohydrateG: string;
  effectiveFrom: string;
};

export const emptyGoalDraft = (today: string): GoalDraft => ({
  energy: '',
  unit: null,
  proteinG: '',
  fatG: '',
  carbohydrateG: '',
  effectiveFrom: today,
});

export function GoalFields({
  draft,
  today,
  onChange,
}: {
  draft: GoalDraft;
  today: string;
  onChange: (change: Partial<GoalDraft>) => void;
}) {
  return (
    <>
      <TextField
        label={t('food.goals.energy')}
        value={draft.energy}
        keyboardType="decimal-pad"
        onChangeText={(energy) => onChange({ energy })}
      />
      <ChoiceGroup
        legend={t('food.form.unit')}
        value={draft.unit}
        options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
        onChange={(unit) => onChange({ unit })}
      />
      <TextField
        label={t('food.goals.protein')}
        value={draft.proteinG}
        keyboardType="decimal-pad"
        onChangeText={(proteinG) => onChange({ proteinG })}
      />
      <TextField
        label={t('food.goals.carbs')}
        value={draft.carbohydrateG}
        keyboardType="decimal-pad"
        onChangeText={(carbohydrateG) => onChange({ carbohydrateG })}
      />
      <TextField
        label={t('food.goals.fat')}
        value={draft.fatG}
        keyboardType="decimal-pad"
        onChangeText={(fatG) => onChange({ fatG })}
      />
      <DateField
        label={t('food.goals.from')}
        initial={today}
        value={draft.effectiveFrom}
        onChange={(effectiveFrom) => onChange({ effectiveFrom })}
      />
    </>
  );
}
