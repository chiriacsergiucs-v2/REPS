// SCR-056 Goals and targets (F-093, F-095; screens.md; D-482..D-485): the person's daily energy and macro goal and
// nutrient and water targets. The two sections arrive as slots, each passed only when its feature is enabled, so a
// disabled build carries no code for it (ADR-015, T-201).
import { HeroImage } from '../../../ui-kit/index.ts';
import { useEffect, type ComponentType, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { FoodContext } from './shared.ts';
import './food.css';

export interface GoalsScreenProps extends FoodContext {
  GoalSlot?: ComponentType<FoodContext> | undefined;
  TargetsSlot?: ComponentType<FoodContext> | undefined;
  /** The weekly budget section (F-107, Task 213); passed only when F-107 is enabled. */
  BudgetSlot?: ComponentType<FoodContext> | undefined;
  /** The per-meal targets section (F-106, Task 210); passed only when F-106 is enabled. */
  MealTargetsSlot?: ComponentType<FoodContext> | undefined;
}

export function GoalsScreen(props: GoalsScreenProps): ReactElement {
  useEffect(() => {
    document.title = `${t('food.goals.title')} · ${t('shell.wordmark')}`;
  }, []);
  return (
    <div className="screen food">
      <div className="screen-header b6-header">
        <HeroImage art="obiective" variant="thumb" />
        <div className="screen-header__text">
          <h1 tabIndex={-1} className="screen__title">
            {t('food.goals.title')}
          </h1>
          <p>{t('food.goals.intro')}</p>
        </div>
      </div>
      {props.GoalSlot ? <props.GoalSlot {...props} /> : null}
      {props.TargetsSlot ? <props.TargetsSlot {...props} /> : null}
      {props.BudgetSlot ? <props.BudgetSlot {...props} /> : null}
      {props.MealTargetsSlot ? <props.MealTargetsSlot {...props} /> : null}
    </div>
  );
}
