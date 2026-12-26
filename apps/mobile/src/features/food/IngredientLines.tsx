// The typed and pasted ingredient builder of the recipe builder (web: food/ui/IngredientLines.tsx; PF-058). The lines
// become proposed rows; a row joins the recipe only when the client confirms it, and an unrecognised one stays as written
// until the client completes or removes it. The state is the recipe draft's, so leaving with rows asks first. Dictation is
// the keyboard's own: the web's microphone control needs a speech library the app does not have.
import { t } from '@reps/i18n';
import { tLines } from '@reps/i18n/food-lines';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { PendingLine } from '@reps/app-core/recipe';
import { readDecimal, type PersonalFood } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { AppText, Button, ChoiceGroup, Surface, TextField, useTheme } from '@reps/ui-native';

export function IngredientLines(props: {
  typed: string;
  pending: PendingLine[];
  /** The client's foods per 100 g. */
  foods: PersonalFood[];
  disabled: boolean;
  onTyped: (typed: string) => void;
  onPropose: () => void;
  onRow: (row: PendingLine) => void;
  onConfirm: (row: PendingLine, foodId: Uuid) => void;
  onDiscard: (key: number) => void;
}) {
  const theme = useTheme();
  return (
    <>
      <TextField
        label={tLines('food.recipe.lines.label')}
        hint={tLines('food.recipe.lines.hint')}
        multiline
        value={props.typed}
        editable={!props.disabled}
        onChangeText={props.onTyped}
      />
      <Button
        variant="secondary"
        label={tLines('food.recipe.lines.parse')}
        disabled={props.disabled}
        onPress={props.onPropose}
      />
      {props.pending.map((row) => {
        const food = props.foods.find((f) => f.id === row.foodId);
        const grams = readDecimal(row.grams);
        const complete = food !== undefined && grams !== null && grams !== '0' && !grams.startsWith('-');
        const named = (action: string): string => t('a11y.itemAction', { action, item: row.text });
        return (
          <Surface key={row.key} style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
            <AppText>{row.text}</AppText>
            {complete ? null : <AppText color="muted">{tLines('food.recipe.lines.unresolved')}</AppText>}
            <ChoiceGroup<string>
              legend={named(tRecipe('food.recipe.builder.food'))}
              layout="stack"
              value={row.foodId === '' ? null : row.foodId}
              options={props.foods.map((f) => ({ value: f.id as string, label: f.name }))}
              disabled={props.disabled}
              onChange={(foodId) => props.onRow({ ...row, foodId })}
            />
            <TextField
              label={tRecipe('food.recipe.builder.grams')}
              accessibilityLabel={named(tRecipe('food.recipe.builder.grams'))}
              hint={t('food.measure.g')}
              keyboardType="decimal-pad"
              value={row.grams}
              editable={!props.disabled}
              onChangeText={(value) => props.onRow({ ...row, grams: value })}
            />
            <Button
              variant="secondary"
              label={tLines('food.recipe.lines.confirm')}
              accessibilityLabel={named(tLines('food.recipe.lines.confirm'))}
              disabled={props.disabled || !complete}
              onPress={() => {
                if (food) props.onConfirm(row, food.id);
              }}
            />
            <Button
              variant="danger"
              label={tLines('food.recipe.lines.discard')}
              accessibilityLabel={named(tLines('food.recipe.lines.discard'))}
              disabled={props.disabled}
              onPress={() => props.onDiscard(row.key)}
            />
          </Surface>
        );
      })}
    </>
  );
}
