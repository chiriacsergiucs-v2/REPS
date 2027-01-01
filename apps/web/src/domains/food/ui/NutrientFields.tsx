// Optional nutrient fields of the label form (SCR-012; F-094; D-483): fibre, sugars, salt, saturated fat in grams and
// cholesterol and sodium in milligrams, per the same basis as the energy value. An empty field is not entered and is
// stored as no value, never as zero. Passed to the form as a slot only when F-094 is enabled (ADR-015, T-201).
import { useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { NumberField } from '../../../ui-kit/index.ts';
import { NUTRIENT_KEYS, NUTRIENT_UNIT, type NutrientDraft, type NutrientKey } from '@reps/domain-food/model';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL } from './shared.ts';
import './food.css';

export interface NutrientFieldsProps {
  value: NutrientDraft;
  onChange(next: NutrientDraft): void;
  errors: Partial<Record<NutrientKey, MessageKey>>;
  readOnly: boolean;
}

const fieldId = (key: NutrientKey): string => ['food', 'nutrient', key].join('-');

export function NutrientFields({ value, onChange, errors, readOnly }: NutrientFieldsProps): ReactElement {
  // Closed until asked for; a value or a refused one is never hidden.
  const [open, setOpen] = useState(() => NUTRIENT_KEYS.some((key) => (value[key] ?? '') !== ''));
  const refused = Object.keys(errors).length > 0;
  return (
    <details className="food__disclosure" open={open || refused} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{t('food.nutrient.optional')}</summary>
      <fieldset className="food__nutrients">
        <legend className="visually-hidden">{t('food.nutrient.section')}</legend>
        {NUTRIENT_KEYS.map((key) => (
          <NumberField
            key={key}
            id={fieldId(key)}
            label={t(NUTRIENT_LABEL[key])}
            unitSuffix={t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[key]])}
            value={value[key] ?? ''}
            onChange={(raw) => !readOnly && onChange({ ...value, [key]: raw })}
            {...(errors[key] ? { error: t(errors[key]) } : {})}
          />
        ))}
      </fieldset>
    </details>
  );
}
