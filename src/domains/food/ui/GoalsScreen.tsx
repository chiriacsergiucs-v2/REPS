// SCR-056 Goals and targets (F-093, F-095; screens.md; D-482..D-485): the person's daily energy and macro goal and
// nutrient and water targets. The two sections arrive as slots, each passed only when its feature is enabled, so a
// disabled build carries no code for it (ADR-015, T-201).
import { useEffect, type ComponentType, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { FoodBack } from './FoodBack.tsx';
import type { FoodContext } from './shared.ts';
import './food.css';

export interface GoalsScreenProps extends FoodContext {
  GoalSlot?: ComponentType<FoodContext> | undefined;
  TargetsSlot?: ComponentType<FoodContext> | undefined;
}

export function GoalsScreen(props: GoalsScreenProps): ReactElement {
  useEffect(() => {
    document.title = `${t('food.goals.title')} · ${t('shell.wordmark')}`;
  }, []);
  return (
    <div className="screen food food--form">
      <FoodBack onPress={() => props.nav.back(props.nav.day(props.today))} />
      <h1 tabIndex={-1} className="screen__title">
        {t('food.goals.title')}
      </h1>
      {props.GoalSlot ? <props.GoalSlot {...props} /> : null}
      {props.TargetsSlot ? <props.TargetsSlot {...props} /> : null}
    </div>
  );
}
