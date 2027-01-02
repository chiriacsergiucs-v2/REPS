// SCR-101 In-app recipe library (web: food/ui/RecipeLibraryScreen.tsx; F-128, drawing UI-177): search the shared recipes
// by name and narrow them by cook time and cost (F-116). The rows are only read; one opens in `LibraryRecipeScreen`.
import { libraryCountText, libraryMetaText, namesRecipe } from '@reps/app-core/recipe-library';
import { costOptions, NO_TIME_COST, timeCostLimits, timeOptions } from '@reps/app-core/time-cost';
import { foodLibrary, type LibraryRecipe } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import { ok } from '@reps/shared/result';
import {
  AppText,
  BackControl,
  Button,
  Card,
  ChoiceGroup,
  HeroImage,
  List,
  ListRow,
  Screen,
  TextField,
  useAnnounce,
  useSubmitErrors,
  useTheme,
  type SubmitAttempt,
} from '@reps/ui-native';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { FEATURE_F_116 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';

export function RecipeLibraryScreen() {
  const theme = useTheme();
  const { accountId } = useJournalContext();
  const [text, setText] = useState('');
  // What was last asked; typing alone asks nothing. Each search takes a new turn, so the same words read again through
  // the loading state and their count is spoken again.
  const [{ query, turn }, setAsked] = useState({ query: '', turn: 0 });
  const [choice, setChoice] = useState(NO_TIME_COST);
  const [refused, setRefused] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(refused);
  const limits = timeCostLimits(choice);
  const idle = query === '' && limits.maxCookMinutes === undefined && limits.maxCostLevel === undefined;
  const [load, reload] = useLoad(
    async () => (idle ? ok<LibraryRecipe[] | null>(null) : foodLibrary.search({ query, ...limits })),
    {
      key: accountId === null ? null : JSON.stringify([accountId, query, turn, choice]),
      onUnauthenticated: strengthRoutes.signIn,
    },
  );
  const found = load.status === 'ready' ? load.value : null;
  const count = found ? libraryCountText(found.length) : null;
  // Spoken here: the count line is mounted anew by each search, so its own live region would stay quiet.
  useAnnounce(count, { everywhere: true });
  if (accountId === null) return null;

  const search = () => {
    const asked = text.trim();
    if (!namesRecipe(asked)) return setRefused({ messages: [tRecipe('food.library.queryRequired')], field: 'query' });
    setRefused(null);
    Keyboard.dismiss();
    setAsked({ query: asked, turn: turn + 1 });
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
        <View style={{ flex: 1 }}>
          <AppText variant="title">{tRecipe('food.library.title')}</AppText>
        </View>
        <HeroImage art="idei-de-mese" variant="thumb" />
      </View>
      <Card>
        <TextField
          ref={fieldRef('query')}
          label={tRecipe('food.library.search')}
          value={text}
          onChangeText={setText}
          maxLength={200}
          returnKeyType="search"
          onSubmitEditing={search}
          {...(refused ? { errorText: tRecipe('food.library.queryRequired') } : {})}
        />
        <Button label={tRecipe('food.library.searchAction')} onPress={search} />
      </Card>
      {FEATURE_F_116 ? (
        <Card>
          <ChoiceGroup
            legend={tRecipe('food.filter.time')}
            layout="chips"
            value={choice.time}
            options={timeOptions()}
            onChange={(time) => setChoice((held) => ({ ...held, time }))}
          />
          <ChoiceGroup
            legend={tRecipe('food.filter.cost')}
            layout="chips"
            value={choice.cost}
            options={costOptions()}
            onChange={(cost) => setChoice((held) => ({ ...held, cost }))}
          />
        </Card>
      ) : null}
      {idle ? <AppText color="muted">{tRecipe('food.library.prompt')}</AppText> : null}
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {count ? <AppText>{count}</AppText> : null}
      {found && found.length === 0 ? <AppText color="muted">{tRecipe('food.library.empty')}</AppText> : null}
      {found && found.length > 0 ? (
        <List>
          {found.map((recipe) => (
            <ListRow
              key={recipe.id}
              title={recipe.title}
              subtitle={libraryMetaText(recipe)}
              onPress={() => foodRoutes.library(recipe.id)}
            />
          ))}
        </List>
      ) : null}
      <AppText variant="caption" color="muted" align="center">
        {tRecipe('food.library.attribution')}
      </AppText>
    </Screen>
  );
}
