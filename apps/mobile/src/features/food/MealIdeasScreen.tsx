// SCR-090 Meal ideas (web: food/ui/MealIdeasScreen.tsx; F-117): the library recipes that fit the energy left in the chosen
// day. The limit is the person's own goal (else the trainer's); the database computes what is left and what fits. A day
// with no goal sends nothing: no limit is invented.
import { pluralText, t } from '@reps/i18n';
import {
  foodData,
  MEAL_IDEAS_EMPTY_KEY,
  mealIdeasMessageKey,
  mealIdeasReads,
  resolveGoal,
  type MealIdeasError,
  type MealIdeasResult,
} from '@reps/domain-food';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { AppText, BackControl, Button, List, ListRow, Screen, StatusBanner } from '@reps/ui-native';
import { useCallback } from 'react';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { energyText } from './shared.ts';
import { LoadingLine } from '../ui.tsx';

type Ideas =
  { kind: 'noGoal' } | { kind: 'ready'; result: MealIdeasResult } | { kind: 'refused'; error: MealIdeasError };
type ReadFailure = { kind: string };

async function readIdeas(date: CivilDate): Promise<Result<Ideas, ReadFailure>> {
  const goals = await foodData.getGoals();
  if (!goals.ok) return err(goals.error);
  const goal =
    resolveGoal({ goals: goals.value, date, setBy: 'client' }) ??
    resolveGoal({ goals: goals.value, date, setBy: 'trainer' });
  if (!goal) return ok({ kind: 'noGoal' });
  const ideas = await mealIdeasReads.getMealIdeas({
    journalDate: date,
    limitEnergy: goal.energy.value,
    energyUnit: goal.energy.unit,
  });
  if (ideas.ok) return ok({ kind: 'ready', result: ideas.value });
  if (ideas.error.kind === 'unauthenticated') return err(ideas.error);
  return ok({ kind: 'refused', error: ideas.error });
}

export function MealIdeasScreen({ date }: { date: CivilDate | null }) {
  const { accountId, today } = useJournalContext();
  const day = date ?? today;
  const read = useCallback(() => readIdeas(day), [day]);
  const [load, reload] = useLoad(read, {
    key: accountId === null ? null : `${accountId}:${day}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  if (accountId === null) return null;
  const ideas = load.status === 'ready' ? load.value : null;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {t('food.ideas.title')}
      </AppText>
      <AppText>{t('food.ideas.intro')}</AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {ideas?.kind === 'noGoal' ? (
        <>
          <AppText color="muted">{t('food.ideas.noGoal')}</AppText>
          <Button variant="secondary" label={t('food.goals.link')} onPress={foodRoutes.goals} />
        </>
      ) : null}
      {ideas?.kind === 'refused' ? (
        ideas.error.kind === 'unit_mismatch' ? (
          <StatusBanner tone="error" message={t(mealIdeasMessageKey(ideas.error))} />
        ) : (
          <RetryBlock text={t(mealIdeasMessageKey(ideas.error))} onRetry={reload} />
        )
      ) : null}
      {ideas?.kind === 'ready' ? <Found result={ideas.result} /> : null}
    </Screen>
  );
}

function Found({ result }: { result: MealIdeasResult }) {
  return (
    <>
      <AppText accessibilityRole="header">{t('food.ideas.remainingTitle')}</AppText>
      <AppText>{t('food.ideas.remaining', { energy: energyText(result.remaining, result.energyUnit) })}</AppText>
      {result.kind === 'none' ? <AppText color="muted">{t(MEAL_IDEAS_EMPTY_KEY)}</AppText> : null}
      {result.kind === 'ideas' ? (
        <>
          <AppText accessibilityRole="header">{t('food.ideas.listLabel')}</AppText>
          <List>
            {result.ideas.map((idea) => (
              <ListRow
                key={idea.id}
                title={idea.title}
                subtitle={pluralText(
                  t('food.ideas.portions', {
                    energy: energyText(idea.energyPerPortion, idea.energyUnit),
                    n: String(idea.portions),
                  }),
                  idea.portions,
                )}
              />
            ))}
          </List>
        </>
      ) : null}
      {result.otherUnitRecipes > 0 ? (
        <AppText variant="caption" color="muted">
          {t('food.ideas.otherUnit', { n: String(result.otherUnitRecipes) })}
        </AppText>
      ) : null}
    </>
  );
}
