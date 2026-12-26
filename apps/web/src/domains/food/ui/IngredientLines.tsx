// The typed, pasted and dictated ingredient builder of the recipe builder (Tasks 441, 442; PF-058). The lines become
// proposed rows; a row joins the recipe only when the client confirms it, and an unrecognised one stays as written until
// the client completes or removes it. The state is the recipe draft's, so leaving with rows asks first.
import type { ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tLines } from '@reps/i18n/food-lines';
import { tRecipe } from '@reps/i18n/food-recipe';
import { readDecimal } from '@reps/domain-food/model';
import type { PersonalFood } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { Button, NumberField, TextField, useFocusAfterRemoval } from '../../../ui-kit/index.ts';
import { VoiceInput } from './VoiceInput.tsx';

/** A row not yet confirmed; `foodId` is empty and `grams` blank where the line was not recognised. */
export type PendingLine = { key: number; text: string; foodId: string; grams: string };

export interface IngredientLinesProps {
  typed: string;
  pending: PendingLine[];
  /** The client's foods per 100 g. */
  foods: PersonalFood[];
  onTyped(typed: string): void;
  onDictated(text: string): void;
  onPropose(): void;
  onRow(row: PendingLine): void;
  onConfirm(row: PendingLine, foodId: Uuid): void;
  onDiscard(key: number): void;
}

export function IngredientLines(props: IngredientLinesProps): ReactElement {
  // Confirm and discard remove their row: the next row takes focus, else the field the lines are typed in.
  const watchRemoval = useFocusAfterRemoval();
  const leaving = () =>
    watchRemoval(document.activeElement?.closest('li') ?? null, () => document.getElementById('recipe-typed-lines'));
  return (
    <div>
      <TextField
        id="recipe-typed-lines"
        multiline
        label={tLines('food.recipe.lines.label')}
        hint={tLines('food.recipe.lines.hint')}
        value={props.typed}
        onChange={props.onTyped}
      />
      {__DICTATION__ ? <VoiceInput label={tLines('food.recipe.dictate')} onText={props.onDictated} /> : null}
      <Button variant="secondary" onPress={props.onPropose}>
        {tLines('food.recipe.lines.parse')}
      </Button>
      {props.pending.length > 0 ? (
        <ul className="food__list" aria-label={tLines('food.recipe.lines.proposed')}>
          {props.pending.map((row) => (
            <Row
              key={row.key}
              row={row}
              {...props}
              onConfirm={(confirmed, foodId) => {
                leaving();
                props.onConfirm(confirmed, foodId);
              }}
              onDiscard={(key) => {
                leaving();
                props.onDiscard(key);
              }}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Row({ row, foods, onRow, onConfirm, onDiscard }: IngredientLinesProps & { row: PendingLine }) {
  const food = foods.find((f) => f.id === row.foodId);
  const grams = readDecimal(row.grams);
  const complete = food !== undefined && grams !== null && grams !== '0' && !grams.startsWith('-');
  const named = (action: string): string => t('a11y.itemAction', { action, item: row.text });
  return (
    <li className="food__entry">
      <span className="food__entry-text">{row.text}</span>
      {complete ? null : <span className="food__meta">{tLines('food.recipe.lines.unresolved')}</span>}
      <label className="field">
        <span className="field__label">{tRecipe('food.recipe.builder.food')}</span>
        <select
          aria-label={named(tRecipe('food.recipe.builder.food'))}
          value={row.foodId}
          onChange={(event) => onRow({ ...row, foodId: event.target.value })}>
          <option value="">{tRecipe('food.recipe.builder.chooseFood')}</option>
          {foods.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <NumberField
        id={['recipe-row', row.key].join('-')}
        label={tRecipe('food.recipe.builder.grams')}
        accessibleName={named(tRecipe('food.recipe.builder.grams'))}
        unitSuffix={t('food.measure.g')}
        value={row.grams}
        onChange={(value) => onRow({ ...row, grams: value })}
      />
      <Button
        variant="secondary"
        {...(complete ? {} : { blockedReason: tLines('food.recipe.lines.unresolved') })}
        accessibleName={named(tLines('food.recipe.lines.confirm'))}
        onPress={() => {
          if (food) onConfirm(row, food.id);
        }}
      >
        {tLines('food.recipe.lines.confirm')}
      </Button>
      <Button
        variant="text"
        accessibleName={named(tLines('food.recipe.lines.discard'))}
        onPress={() => onDiscard(row.key)}
      >
        {tLines('food.recipe.lines.discard')}
      </Button>
    </li>
  );
}
