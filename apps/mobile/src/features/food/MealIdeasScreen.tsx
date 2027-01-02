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
  type CostLevel,
  type MealIdeasError,
  type MealIdeasResult,
} from '@reps/domain-food';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  ChoiceGroup,
  Card,
  HeroImage,
  Icon,
  ListRow,
  Screen,
  StatusBanner,
  Surface,
  TextButton,
  TextField,
  useTheme,
} from '@reps/ui-native';
import { useCallback, useState } from 'react';
import { FEATURE_F_099, FEATURE_F_128 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { energyText } from './shared.ts';
import { LoadingLine } from '../ui.tsx';

type Ideas =
  { kind: 'noGoal' } | { kind: 'ready'; result: MealIdeasResult } | { kind: 'refused'; error: MealIdeasError };
type ReadFailure = { kind: string };
type Filters = { maxCookMinutes?: number; maxCostLevel?: CostLevel };

const COST_LEVELS: ReadonlyArray<CostLevel> = ['cheap', 'medium', 'expensive'];
const WHOLE_MINUTES = /^\d{1,9}$/;

async function readIdeas(date: CivilDate, filters: Filters): Promise<Result<Ideas, ReadFailure>> {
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
    ...filters,
  });
  if (ideas.ok) return ok({ kind: 'ready', result: ideas.value });
  if (ideas.error.kind === 'unauthenticated') return err(ideas.error);
  return ok({ kind: 'refused', error: ideas.error });
}

export function MealIdeasScreen({ date }: { date: CivilDate | null }) {
  const { accountId, today } = useJournalContext();
  const theme = useTheme();
  const day = date ?? today;
  const [minutes, setMinutes] = useState('');
  const [cost, setCost] = useState<CostLevel | 'any'>('any');
  const [minutesRefused, setMinutesRefused] = useState(false);
  // What was last applied; typing alone asks nothing.
  const [filters, setFilters] = useState<Filters>({});
  const read = useCallback(() => readIdeas(day, filters), [day, filters]);
  const [load, reload] = useLoad(read, {
    key:
      accountId === null ? null : `${accountId}:${day}:${filters.maxCookMinutes ?? ''}:${filters.maxCostLevel ?? ''}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  if (accountId === null) return null;
  const ideas = load.status === 'ready' ? load.value : null;
  const apply = (): void => {
    const typed = minutes.trim();
    if (typed !== '' && !WHOLE_MINUTES.test(typed)) return setMinutesRefused(true);
    setMinutesRefused(false);
    setFilters({
      ...(typed === '' ? {} : { maxCookMinutes: Number(typed) }),
      ...(cost === 'any' ? {} : { maxCostLevel: cost }),
    });
  };
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space6 }}>
        <HeroImage art="idei-de-mese" variant="banner" />
        <AppText variant="title" accessibilityRole="header">
          {t('food.ideas.title')}
        </AppText>
        <AppText>{t('food.ideas.intro')}</AppText>
      </Surface>
      {ideas?.kind === 'noGoal' ? null : (
        <Card>
          <TextField
            label={t('food.ideas.filter.cookMinutes')}
            value={minutes}
            keyboardType="number-pad"
            onChangeText={setMinutes}
            {...(minutesRefused ? { errorText: t('food.ideas.invalid.maxCookMinutes') } : {})}
          />
          <ChoiceGroup
            legend={t('food.ideas.filter.cost')}
            value={cost}
            options={[
              { value: 'any' as const, label: t('food.ideas.filter.anyCost') },
              ...COST_LEVELS.map((level) => ({ value: level, label: t(`food.ideas.cost.${level}`) })),
            ]}
            onChange={setCost}
          />
          <Button label={t('food.ideas.filter.apply')} onPress={apply} />
        </Card>
      )}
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
      {ideas?.kind === 'ready' ? <Found result={ideas.result} filtered={Object.keys(filters).length > 0} /> : null}
    </Screen>
  );
}

function Found({ result, filtered }: { result: MealIdeasResult; filtered: boolean }) {
  const theme = useTheme();
  return (
    <>
      <Card title={t('food.ideas.remainingTitle')}>
        <Icon name="flame" size={24} color={theme.colors.focus} />
        <AppText variant="title" color="focus">
          {t('food.ideas.remaining', { energy: energyText(result.remaining, result.energyUnit) })}
        </AppText>
        <TextButton label={t('food.goals.link')} onPress={foodRoutes.goals} />
      </Card>
      {result.kind === 'none' ? (
        <AppText color="muted">{t(filtered ? 'food.ideas.emptyFiltered' : MEAL_IDEAS_EMPTY_KEY)}</AppText>
      ) : null}
      {result.kind === 'ideas' ? (
        <>
          <AppText accessibilityRole="header" size={18}>
            {t('food.ideas.listLabel')}
          </AppText>
          {result.ideas.map((idea) => (
            <ListRow
              key={idea.id}
              icon="utensils"
              title={idea.title}
              {...(FEATURE_F_128 && FEATURE_F_099 ? { onPress: () => foodRoutes.library(idea.id) } : {})}
              subtitle={[
                pluralText(
                  t('food.ideas.portions', {
                    energy: energyText(idea.energyPerPortion, idea.energyUnit),
                    n: String(idea.portions),
                  }),
                  idea.portions,
                ),
                idea.cookMinutes === null ? null : t('food.ideas.minutes', { n: String(idea.cookMinutes) }),
                idea.costLevel === null
                  ? null
                  : t('food.ideas.costBadge', { cost: t(`food.ideas.cost.${idea.costLevel}`).toLowerCase() }),
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          ))}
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
