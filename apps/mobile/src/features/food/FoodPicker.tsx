// The searchable choice of one own food (or recipe): only the first matches are drawn, with the chosen one kept in the
// list, so a long list stays short on the screen and for screen readers. The search ignores case and diacritics.
import { t } from '@reps/i18n';
import { AppText, ChoiceGroup, TextField, useTheme, type TextFieldProps } from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';

const MAX_RESULTS = 8;

const fold = (value: string): string => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function FoodPicker({
  legend,
  value,
  options,
  onChange,
  errorText,
  disabled = false,
  ref: inputRef,
}: {
  legend: string;
  value: string | null;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
  errorText?: string | undefined;
  disabled?: boolean;
  /** The search field, for moving screen-reader focus to the picker. */
  ref?: TextFieldProps['ref'];
}) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const wanted = fold(query);
  const matches = options.filter((option) => fold(option.label).includes(wanted));
  const first = matches.slice(0, MAX_RESULTS);
  const chosen = options.find((option) => option.value === value);
  const shown = chosen && !first.includes(chosen) ? [chosen, ...first] : first;
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <TextField
        {...(inputRef ? { ref: inputRef } : {})}
        label={t('food.picker.search')}
        accessibilityLabel={t('a11y.itemAction', { action: t('food.picker.search'), item: legend })}
        value={query}
        editable={!disabled}
        onChangeText={setQuery}
      />
      <ChoiceGroup<string>
        legend={legend}
        layout="stack"
        value={value}
        options={shown}
        disabled={disabled}
        onChange={onChange}
        {...(errorText ? { errorText } : {})}
      />
      {matches.length === 0 ? <AppText color="muted">{t('food.picker.none')}</AppText> : null}
      {matches.length > MAX_RESULTS ? (
        <AppText color="muted">
          {t('food.picker.more', { shown: String(MAX_RESULTS), total: String(matches.length) })}
        </AppText>
      ) : null}
    </View>
  );
}
