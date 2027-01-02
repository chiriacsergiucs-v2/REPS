// SCR-092 Recipe link (web: food/ui/RecipeLinkScreen.tsx; F-119, drawing UI-168): the address the person says a recipe
// came from. It is saved with the recipe (the recipe is replaced whole with `sourceUrl`), checked by the database and only
// opened by the person, never fetched. A retry resends the held operation id and writes once (ADR-010).
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import { tRunA } from '@reps/i18n/run-a';
import { baseCommandMessage } from '@reps/i18n/food-keys';
import { foodRecipes, type Recipe, type RecipeError, type RecipeInput } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { AppText, BackControl, Button, Card, Screen, StatusBanner, TextField } from '@reps/ui-native';
import { useNavigation, usePreventRemove } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { confirmDiscard } from '../confirm-discard.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import type { Note } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { MissingRecipe } from './MissingRecipe.tsx';

/** Opens the address in the system browser, on the person's press only. */
export function SourceLinkButton({ url, label }: { url: string; label: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        label={label}
        onPress={() => {
          setFailed(false);
          Linking.openURL(url).catch(() => setFailed(true));
        }}
      />
      {failed ? <StatusBanner tone="error" message={t('error.generic')} /> : null}
    </>
  );
}

export function RecipeLinkScreen({ recipeId }: { recipeId: Uuid }) {
  const { accountId, online } = useJournalContext();
  if (accountId === null) return null;
  return <Link key={[accountId, recipeId].join(':')} accountId={accountId} online={online} recipeId={recipeId} />;
}

type Props = { accountId: AccountId; online: boolean; recipeId: Uuid };

function Link(props: Props) {
  const { accountId, recipeId } = props;
  const read = async () => {
    const list = await foodRecipes.listRecipes({ accountId });
    return list.ok ? ok({ recipe: list.value.find((r) => r.id === recipeId) ?? null }) : err(list.error);
  };
  const [load, reload] = useLoad(read, { key: `${accountId}:${recipeId}`, onUnauthenticated: strengthRoutes.signIn });

  if (load.status === 'ready' && !load.value.recipe) return <MissingRecipe />;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {tRunA('food.recipe.link.title')}
      </AppText>
      <AppText>{tRunA('food.recipe.link.intro')}</AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {load.status === 'ready' && load.value.recipe ? <LinkForm {...props} initial={load.value.recipe} /> : null}
    </Screen>
  );
}

function LinkForm(props: Props & { initial: Recipe }) {
  const { accountId, online } = props;
  const navigation = useNavigation();
  // Held here, not refetched: a focus refetch never overwrites what is being typed.
  const [recipe, setRecipe] = useState(props.initial);
  const [url, setUrl] = useState(props.initial.sourceUrl ?? '');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const inFlight = useRef(false);
  const held = useRef<RecipeInput | null>(null);
  const dirty = url !== (recipe.sourceUrl ?? '');
  usePreventRemove(dirty, ({ data }) => confirmDiscard(() => navigation.dispatch(data.action)));

  const fail = (text: string) => setNote({ tone: 'error', text });

  const send = async (input: RecipeInput): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return fail(t('error.offlineWrite'));
    inFlight.current = true;
    held.current = input;
    setBusy(true);
    setNote(null);
    setFieldError(null);
    const key = pendingKey(accountId, 'food_save_recipe', recipe.id);
    const done = await runWithPending(key, input, (operationId) =>
      foodRecipes.saveRecipe(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind === 'unconfirmed') {
        setUnconfirmed(true);
        return fail(t('food.form.unconfirmed'));
      }
      // A retry refused offline sent nothing: the first send is still unanswered, so its input stays held.
      if (done.error.kind !== 'offline' || !unconfirmed) {
        held.current = null;
        setUnconfirmed(false);
      }
      return refused(done.error);
    }
    held.current = null;
    setUnconfirmed(false);
    setRecipe(done.value);
    setUrl(done.value.sourceUrl ?? '');
    setNote({
      tone: 'ok',
      text: tRunA(done.value.sourceUrl === null ? 'food.recipe.link.deleted' : 'food.recipe.link.saved'),
    });
  };

  const refused = (error: CommandError<RecipeError>): void => {
    const base = baseCommandMessage(error);
    if (base) return fail(t(base));
    if (error.kind === 'invalid' && 'field' in error && error.field === 'sourceUrl') {
      const tooLong = 'code' in error && error.code === 'too_long';
      return setFieldError(tRunA(tooLong ? 'food.recipe.link.tooLong' : 'food.recipe.link.invalid'));
    }
    if (error.kind === 'not_found') return fail(tRunA('food.recipe.link.ingredientGone'));
    if (error.kind === 'stale_revision') {
      // The stored recipe is shown again; the typed address stays for the next save.
      setRecipe(error.current);
      return fail(t('conflict.title'));
    }
    fail(t('error.generic'));
  };

  const save = (sourceUrl: string | null): void => {
    if (unconfirmed && held.current) return void send(held.current);
    // A copied library recipe has no batch weight or ingredients, which a recipe save requires (C-FO-65).
    if (recipe.batchWeightGrams === null) return setFieldError(tRecipe('food.recipe.perPortion.none'));
    void send({
      recipeId: recipe.id,
      baseRevision: recipe.revision,
      name: recipe.name,
      batchWeightGrams: recipe.batchWeightGrams,
      ingredients: recipe.ingredients,
      sourceUrl,
    });
  };

  return (
    <>
      <Card>
        <TextField
          label={tRunA('food.recipe.sourceUrl')}
          value={url}
          editable={!busy && !unconfirmed}
          keyboardType="url"
          autoCapitalize="none"
          onChangeText={(next) => {
            if (inFlight.current || unconfirmed) return;
            setUrl(next);
            setFieldError(null);
            setNote(null);
          }}
          {...(fieldError === null ? {} : { errorText: fieldError })}
        />
        <AppText>{tRunA('food.recipe.link.warning')}</AppText>
        <NoteLine note={note} />
        <Button
          label={unconfirmed ? t('action.retry') : tRunA('food.recipe.link.save')}
          disabled={busy}
          onPress={() => save(url)}
        />
      </Card>
      {recipe.sourceUrl === null ? null : (
        <Card>
          <AppText accessibilityRole="header">{tRunA('food.recipe.link.savedTitle')}</AppText>
          <AppText>{recipe.name}</AppText>
          <AppText variant="caption" color="muted">
            {tRunA('food.recipe.link.savedState')}
          </AppText>
          <SourceLinkButton url={recipe.sourceUrl} label={tRunA('food.recipe.link.open')} />
          {unconfirmed ? null : (
            <Button
              variant="danger"
              label={tRunA('food.recipe.link.delete')}
              disabled={busy}
              onPress={() => save(null)}
            />
          )}
        </Card>
      )}
    </>
  );
}
