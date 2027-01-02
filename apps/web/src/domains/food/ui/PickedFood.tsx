// The picked food of Adaugă aliment (ADR-062, as drawn): its name and portion energy, the portion stepper and the
// portion's macros. The fields below stay the place to type.
import type { ReactElement } from 'react';
import { portionMacros, stepPortion } from '@reps/app-core/food-picked';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { LabelEntryDraft, PortionMeasure } from '@reps/domain-food/model';
import { Button, HeroImage, Icon } from '../../../ui-kit/index.ts';
import { MEASURE_KEY } from './shared.ts';
import './food.css';

export function PickedFood(props: {
  draft: LabelEntryDraft;
  measure: PortionMeasure | null;
  energy: string | null;
  locked: boolean;
  /** The meal of a new entry, named on the painting. */
  meal?: string | null;
  onPortion(portionQuantity: string): void;
}): ReactElement {
  const { draft, measure, energy, locked, meal, onPortion } = props;
  const step = (direction: 1 | -1) => () => onPortion(stepPortion(draft.portionQuantity, draft.basis, direction));
  const macros = portionMacros(draft);
  return (
    <div className="card food__picked">
      <div className="food__picked-art">
        <HeroImage art="original-b-food" variant="banner" />
        {meal ? <span className="badge">{tFoodMarks('food.add.selectedFor', { meal })}</span> : null}
      </div>
      <div className="food__picked-line">
        <p className="food__picked-name">{draft.foodName}</p>
        {energy === null ? null : <p className="food__picked-energy">{energy}</p>}
      </div>
      <div className="food__stepper">
        <Button variant="secondary" locked={locked} accessibleName={t('food.portion.less')} onPress={step(-1)}>
          <Icon name="minus" />
        </Button>
        <span className="food__metric">
          {[draft.portionQuantity || '0', measure ? t(MEASURE_KEY[measure]) : ''].join(' ').trim()}
        </span>
        <Button variant="secondary" locked={locked} accessibleName={t('food.portion.more')} onPress={step(1)}>
          <Icon name="plus" />
        </Button>
      </div>
      {macros.length > 0 ? (
        <ul className="food__pills">
          {macros.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
