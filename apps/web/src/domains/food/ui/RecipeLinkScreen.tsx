// SCR-092 Recipe link (Task 280, PT-532; F-119; drawing UI-168): the address the client says a recipe came from. The
// address is saved with the recipe (C-FO-65: the recipe is replaced whole with `sourceUrl`), checked by the database and
// only opened by the person, never fetched (T-178). Not shown from the drawing: the "Nume afișat" field (no contract or
// column holds a display name). A retry resends the held operation id and writes once (ADR-010). Text via t() (QG-07).
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import { tRunA } from '@reps/i18n/run-a';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import type { FoodRecipes, Recipe, RecipeError, RecipeInput } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import {
  Button,
  focusFirstInvalid,
  LoadingState,
  readFailureText,
  TextField,
  useDocumentTitle,
  useLeaveGuard,
  useLoad,
  useToast,
  ReadError,
} from '../../../ui-kit/index.ts';
import { DiscardDialog } from './DiscardDialog.tsx';
import { baseCommandMessage } from './shared.ts';
import './food.css';

/** A plain anchor: the browser opens it on the person's action, with no referrer and no handle back to the app. */
function SourceAnchor({ url, label }: { url: string; label: string }): ReactElement {
  return (
    <a className="link link--standalone" href={url} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

/** The part of the recipe screen (SCR-088): the saved link and the way to SCR-092. Passed only while F-119 is on. */
export function RecipeSourceLinks({ url, linkHref }: { url: string | null; linkHref: string }): ReactElement {
  return (
    <>
      {url === null ? null : <SourceAnchor url={url} label={tRunA('food.recipe.openSource')} />}
      <a className="link link--standalone" href={linkHref}>
        {tRunA('food.recipe.link.title')}
      </a>
    </>
  );
}

export interface RecipeLinkScreenProps {
  recipes: FoodRecipes;
  accountId: AccountId;
  recipeId: Uuid;
  online: boolean;
  /** Shown when the recipe is not one of the owner's. */
  missing: ReactNode;
}

export function RecipeLinkScreen(props: RecipeLinkScreenProps): ReactElement {
  const { recipes, accountId, recipeId, missing } = props;
  const read = useCallback(async () => {
    const list = await recipes.listRecipes({ accountId });
    return list.ok ? ok({ recipe: list.value.find((r) => r.id === recipeId) ?? null }) : err(list.error);
  }, [recipes, accountId, recipeId]);
  const [load, reload] = useLoad<{ recipe: Recipe | null }, { readonly kind: string }>(read);
  useDocumentTitle(tRunA('food.recipe.link.title'));

  if (load.status === 'ready' && !load.value.recipe) return <>{missing}</>;
  return (
    <div className="screen food recipe-link">
      <h1 tabIndex={-1} className="screen__title">
        {tRunA('food.recipe.link.title')}
      </h1>
      <p>{tRunA('food.recipe.link.intro')}</p>
      {load.status === 'loading' ? <LoadingState rows={3} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {load.status === 'ready' && load.value.recipe ? <LinkForm {...props} initial={load.value.recipe} /> : null}
    </div>
  );
}

function LinkForm(props: RecipeLinkScreenProps & { initial: Recipe }): ReactElement {
  const { recipes, accountId, online } = props;
  // Held here, not refetched: a focus refetch never overwrites what is being typed.
  const [recipe, setRecipe] = useState(props.initial);
  const [url, setUrl] = useState(props.initial.sourceUrl ?? '');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const inFlight = useRef(false);
  const held = useRef<RecipeInput | null>(null);
  const toast = useToast();
  const dirty = url !== (recipe.sourceUrl ?? '');
  useLeaveGuard(dirty, (proceed) => setLeaving(() => proceed));
  useEffect(() => focusFirstInvalid(formRef.current), [fieldError]);

  const send = async (input: RecipeInput): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setFailure(t('error.offlineWrite'));
    inFlight.current = true;
    held.current = input;
    setBusy(true);
    setFailure(null);
    setFieldError(null);
    const key = pendingKey(accountId, 'food_save_recipe', recipe.id);
    const done = await runWithPending(key, input, (operationId) =>
      recipes.saveRecipe(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind === 'unconfirmed') {
        setUnconfirmed(true);
        return setFailure(t('food.form.unconfirmed'));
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
    toast.show({
      tone: 'ok',
      text: tRunA(done.value.sourceUrl === null ? 'food.recipe.link.deleted' : 'food.recipe.link.saved'),
    });
  };

  const refused = (error: CommandError<RecipeError>): void => {
    const base = baseCommandMessage(error);
    if (base) return setFailure(t(base));
    if (error.kind === 'invalid' && 'field' in error && error.field === 'sourceUrl') {
      const tooLong = 'code' in error && error.code === 'too_long';
      return setFieldError(tRunA(tooLong ? 'food.recipe.link.tooLong' : 'food.recipe.link.invalid'));
    }
    if (error.kind === 'not_found') return setFailure(tRunA('food.recipe.link.ingredientGone'));
    if (error.kind === 'stale_revision') {
      // The stored recipe is shown again; the typed address stays for the next save.
      setRecipe(error.current);
      return setFailure(t('conflict.title'));
    }
    setFailure(t('error.generic'));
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
      <form
        ref={formRef}
        className="card"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save(url);
        }}
      >
        <fieldset disabled={unconfirmed} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <TextField
            id="recipe-source-url"
            label={tRunA('food.recipe.sourceUrl')}
            value={url}
            onChange={(next) => {
              setUrl(next);
              setFieldError(null);
              setFailure(null);
            }}
            {...(fieldError === null ? {} : { error: fieldError })}
          />
        </fieldset>
        <p>{tRunA('food.recipe.link.warning')}</p>
        {failure ? (
          <p role="alert" className="field__error">
            {failure}
          </p>
        ) : null}
        <Button variant="primary" type="submit" busy={busy}>
          {unconfirmed ? t('action.retry') : tRunA('food.recipe.link.save')}
        </Button>
      </form>
      {recipe.sourceUrl === null ? null : (
        <section className="card" aria-labelledby="recipe-source-saved">
          <h2 id="recipe-source-saved">{tRunA('food.recipe.link.savedTitle')}</h2>
          <p>{recipe.name}</p>
          <p className="food__meta">{tRunA('food.recipe.link.savedState')}</p>
          <SourceAnchor url={recipe.sourceUrl} label={tRunA('food.recipe.link.open')} />
          {unconfirmed ? null : (
            <Button variant="text" busy={busy} onPress={() => save(null)}>
              {tRunA('food.recipe.link.delete')}
            </Button>
          )}
        </section>
      )}
      <DiscardDialog open={leaving !== null} onKeep={() => setLeaving(null)} onDiscard={() => leaving?.()} />
    </>
  );
}
