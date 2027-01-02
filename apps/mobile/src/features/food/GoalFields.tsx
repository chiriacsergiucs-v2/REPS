// The fields of a goal (F-093), shared by the person's own goal (GoalsScreen) and a trainer's (TrainerGoalForm): energy and
// its unit, optional protein, carbohydrate and fat in grams and a start date. Nothing is suggested or prefilled.
import type { EnergyUnit, GoalField } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { ChoiceGroup, TextField, useTheme } from '@reps/ui-native';
import { useRef, type ComponentRef } from 'react';
import { View, type TextInput } from 'react-native';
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
  problems = [],
  onChange,
  onSubmit,
}: {
  draft: GoalDraft;
  today: string;
  /** The fields the last save was refused for (the domain's field names); `energy` covers the unit too. */
  problems?: ReadonlyArray<GoalField>;
  onChange: (change: Partial<GoalDraft>) => void;
  /** The keyboard's "done" key on the last field saves. */
  onSubmit?: () => void;
}) {
  const theme = useTheme();
  const row = { flexDirection: 'row', alignItems: 'flex-end', gap: theme.spacing.space2 } as const;
  const cell = { flex: 1, minWidth: 0 } as const;
  const protein = useRef<ComponentRef<typeof TextInput>>(null);
  const carbs = useRef<ComponentRef<typeof TextInput>>(null);
  const fat = useRef<ComponentRef<typeof TextInput>>(null);
  const refused = (field: GoalField, text: string): { errorText?: string } =>
    problems.includes(field) ? { errorText: text } : {};
  const macro = (field: GoalField) => refused(field, tAuditW4('form.zeroOrMore'));
  return (
    <>
      <View style={row}>
        <View style={cell}>
          <TextField
            label={t('food.goals.energy')}
            value={draft.energy}
            keyboardType="decimal-pad"
            onChangeText={(energy) => onChange({ energy })}
            returnKeyType="next"
            onSubmitEditing={() => protein.current?.focus()}
            {...(draft.unit === null ? {} : refused('energy', tAuditW4('form.positive')))}
          />
        </View>
        <View style={cell}>
          <ChoiceGroup
            layout="segmented"
            legend={t('food.form.unit')}
            value={draft.unit}
            options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
            onChange={(unit) => onChange({ unit })}
            {...(draft.unit === null ? refused('energy', t('food.form.unitRequired')) : {})}
          />
        </View>
      </View>
      <View style={row}>
        <View style={cell}>
          <TextField
            label={tAuditW4('food.goals.proteinOptional')}
            value={draft.proteinG}
            keyboardType="decimal-pad"
            onChangeText={(proteinG) => onChange({ proteinG })}
            ref={protein}
            returnKeyType="next"
            onSubmitEditing={() => carbs.current?.focus()}
            {...macro('proteinG')}
          />
        </View>
        <View style={cell}>
          <TextField
            label={tAuditW4('food.goals.carbsOptional')}
            value={draft.carbohydrateG}
            keyboardType="decimal-pad"
            onChangeText={(carbohydrateG) => onChange({ carbohydrateG })}
            ref={carbs}
            returnKeyType="next"
            onSubmitEditing={() => fat.current?.focus()}
            {...macro('carbohydrateG')}
          />
        </View>
        <View style={cell}>
          <TextField
            label={tAuditW4('food.goals.fatOptional')}
            value={draft.fatG}
            keyboardType="decimal-pad"
            onChangeText={(fatG) => onChange({ fatG })}
            ref={fat}
            returnKeyType="done"
            onSubmitEditing={onSubmit}
            {...macro('fatG')}
          />
        </View>
      </View>
      <DateField
        label={t('food.goals.from')}
        initial={today}
        value={draft.effectiveFrom}
        onChange={(effectiveFrom) => onChange({ effectiveFrom })}
        {...refused('effectiveFrom', tAuditW4('form.dateNeeded'))}
      />
    </>
  );
}
