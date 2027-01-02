// SCR-101 In-app recipe library (Task 283, F-128; drawing UI-177): search the shared recipes by name, open one and copy
// it into the own recipes (C-FO-101). The library rows are only read. The search text, the filters and the opened recipe
// live in the address, so the system Back walks them. A retry of a copy sends the held operation id and writes once
// (ADR-010). The filters (F-116, Task 325) come in as a slot. Not shown from the drawing: the "Favorite" and "Ale mele"
// chips (no favourite recipes exist; own recipes are the recipes tab).
import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactElement } from 'react';
import { pluralText, t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import { pendingKey, runWithPending } from '@reps/backend';
import { energyText } from '@reps/app-core/food';
import type { FoodLibrary, LibraryFilters, LibraryRecipe } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { IanaZone } from '@reps/shared/time';
import {
  BackControl,
  Button,
  Card,
  EmptyState,
  ListRow,
  LoadingState,
  readFailureText,
  TextField,
  useDocumentTitle,
  useFocusRefusal,
  useLoad,
  useShowMore,
  useToast,
  ReadError,
} from '../../../ui-kit/index.ts';
import type { TimeCostChoice } from '@reps/app-core/time-cost';
import type { TimeCostFiltersProps } from './TimeCostFilters.tsx';
import { baseCommandMessage, decimalText } from './shared.ts';
import './food.css';

export interface RecipeLibraryScreenProps {
  library: FoodLibrary;
  accountId: AccountId;
  zone: IanaZone;
  online: boolean;
  onBack(): void;
  /** The opened recipe, from the address; null on the list. */
  recipeId: Uuid | null;
  query: string;
  choice: TimeCostChoice;
  onSearch(query: string, choice: TimeCostChoice): void;
  recipeHref(id: Uuid): string;
  onCopied(id: Uuid): void;
  /** The cook time and cost filters; absent while F-116 is off. */
  Filters?: ComponentType<TimeCostFiltersProps>;
  /** The limits the chosen filters ask of the search; absent while F-116 is off. */
  limits?: LibraryFilters;
}

const meta = (recipe: LibraryRecipe): string =>
  [
    pluralText(t('food.measure.servingsCount', { n: String(recipe.portions) }), recipe.portions),
    ...(recipe.cookMinutes === null ? [] : [tRecipe('food.library.minutes', { n: String(recipe.cookMinutes) })]),
    tRecipe('food.library.perPortion', { energy: energyText(recipe.energyPerPortion, recipe.energyUnit) }),
  ].join(' · ');

const lineAmount = ({ quantity, measure }: LibraryRecipe['ingredients'][number]): string => {
  const n = decimalText(quantity);
  if (measure === 'serving') return pluralText(t('food.measure.servingsCount', { n }), Number(quantity));
  if (measure === 'piece') return tRecipe('food.library.piece', { n });
  return `${n} ${t(measure === 'mL' ? 'food.measure.ml' : 'food.measure.g')}`;
};

export function RecipeLibraryScreen(props: RecipeLibraryScreenProps): ReactElement {
  return (
    <div className="screen food">
      <BackControl label={t('action.back')} onPress={props.onBack} />
      {props.recipeId ? <Detail {...props} recipeId={props.recipeId} /> : <Search {...props} />}
      <p className="food__meta">{tRecipe('food.library.attribution')}</p>
    </div>
  );
}

/** The database answers at most this many (C-FO-101). */
const SEARCH_CAP = 50;

function Search(props: RecipeLibraryScreenProps): ReactElement {
  const { library, query, choice, limits, onSearch, Filters } = props;
  const [text, setText] = useState(query);
  const [missing, setMissing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [form, refused] = useFocusRefusal<HTMLFormElement>();
  useDocumentTitle(tRecipe('food.library.title'));
  const maxCookMinutes = limits?.maxCookMinutes;
  const maxCostLevel = limits?.maxCostLevel;
  const search = (): void => {
    const asked = text.trim();
    // Punctuation alone names no recipe: it counts as nothing written.
    const empty = !/[\p{L}\p{N}]/u.test(asked);
    setMissing(empty);
    if (empty) return refused();
    if (asked === query) return setAttempt((n) => n + 1);
    onSearch(asked, choice);
  };

  return (
    <>
      <h1 tabIndex={-1} className="screen__title">
        {tRecipe('food.library.title')}
      </h1>
      <div className="card">
        <form
          ref={form}
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            search();
          }}
        >
          <TextField
            label={tRecipe('food.library.search')}
            value={text}
            onChange={setText}
            search
            maxLength={200}
            {...(missing ? { error: tRecipe('food.library.queryRequired') } : {})}
          />
          <Button variant="primary" onPress={search}>
            {tRecipe('food.library.searchAction')}
          </Button>
        </form>
      </div>
      {Filters ? (
        <div className="card">
          <Filters value={choice} onChange={(next) => onSearch(query, next)} />
        </div>
      ) : null}
      {/* Keyed by what was asked, so the answer to an earlier query is never shown for this one. */}
      <Results
        key={JSON.stringify([query, maxCookMinutes, maxCostLevel])}
        library={library}
        query={query}
        maxCookMinutes={maxCookMinutes}
        maxCostLevel={maxCostLevel}
        attempt={attempt}
        recipeHref={props.recipeHref}
      />
    </>
  );
}

function Results({
  library,
  query,
  maxCookMinutes,
  maxCostLevel,
  attempt,
  recipeHref,
}: {
  library: FoodLibrary;
  query: string;
  maxCookMinutes: LibraryFilters['maxCookMinutes'] | undefined;
  maxCostLevel: LibraryFilters['maxCostLevel'] | undefined;
  /** A new number asks the same query again. */
  attempt: number;
  recipeHref(id: Uuid): string;
}): ReactElement {
  const idle = query === '' && maxCookMinutes === undefined && maxCostLevel === undefined;
  const read = useCallback(async () => {
    void attempt;
    return idle
      ? ok<LibraryRecipe[] | null>(null)
      : library.search({
          query,
          ...(maxCookMinutes === undefined ? {} : { maxCookMinutes }),
          ...(maxCostLevel === undefined ? {} : { maxCostLevel }),
        });
  }, [library, idle, query, maxCookMinutes, maxCostLevel, attempt]);
  const [load, reload] = useLoad<LibraryRecipe[] | null, { readonly kind: string }>(read);
  const found = load.status === 'ready' ? load.value : null;
  const { shown, more } = useShowMore(found ?? []);
  const count = (shown: number): string =>
    tRecipe(shown >= SEARCH_CAP ? 'food.library.capped' : 'food.filter.count', { n: String(shown) });

  return (
    <>
      {load.status === 'loading' ? <LoadingState rows={3} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {idle ? <p>{tRecipe('food.library.prompt')}</p> : null}
      <p role="status">{found ? count(found.length) : ''}</p>
      {found && found.length === 0 ? <EmptyState text={tRecipe('food.library.empty')} /> : null}
      {found && found.length > 0 ? (
        <div className="card">
          <ul className="list">
            {shown.map((recipe) => (
              <li key={recipe.id}>
                <ListRow to={recipeHref(recipe.id)} title={recipe.title} meta={meta(recipe)} />
              </li>
            ))}
          </ul>
          {more}
        </div>
      ) : null}
    </>
  );
}

function Detail(props: RecipeLibraryScreenProps & { recipeId: Uuid }): ReactElement {
  const { library, recipeId, accountId, zone, online } = props;
  const read = useCallback(() => library.getRecipe({ id: recipeId }), [library, recipeId]);
  const [load, reload] = useLoad<LibraryRecipe | null, { readonly kind: string }>(read);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const toast = useToast();
  const recipe = load.status === 'ready' ? load.value : null;
  useDocumentTitle(recipe?.title ?? tRecipe('food.library.title'));
  const heading = useRef<HTMLHeadingElement>(null);
  const named = recipe !== null;
  useEffect(() => {
    if (named) heading.current?.focus();
  }, [named]);

  const copy = async (): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setError(t('error.offlineWrite'));
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const input = { libraryRecipeId: recipeId, entryZone: zone };
    const done = await runWithPending(
      pendingKey(accountId, 'food_copy_library_recipe', recipeId),
      input,
      (operationId) => library.copyRecipe(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) return setError(t(baseCommandMessage(done.error) ?? 'error.generic'));
    toast.show({ tone: 'ok', text: tRecipe('food.library.copied') });
    props.onCopied(done.value.id);
  };

  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="screen__title">
        {recipe?.title ?? tRecipe('food.library.title')}
      </h1>
      {load.status === 'loading' ? <LoadingState rows={4} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {load.status === 'ready' && !recipe ? <EmptyState text={tRecipe('food.library.empty')} /> : null}
      {recipe ? (
        <>
          <p>{meta(recipe)}</p>
          <Card title={tRecipe('food.recipe.ingredients')}>
            <ul className="food__list">
              {recipe.ingredients.map((line, index) => (
                <li key={index} className="food__entry">
                  <span className="food__entry-text">{line.foodName}</span>
                  <span className="food__meta">{lineAmount(line)}</span>
                </li>
              ))}
            </ul>
          </Card>
          {recipe.steps.length > 0 ? (
            <Card title={tRecipe('food.library.steps')}>
              <ol>
                {recipe.steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            </Card>
          ) : null}
          <p role="alert" className="field__error">
            {error ?? ''}
          </p>
          <Button variant="primary" busy={busy} onPress={() => void copy()}>
            {tRecipe('food.library.copy')}
          </Button>
        </>
      ) : null}
    </>
  );
}
