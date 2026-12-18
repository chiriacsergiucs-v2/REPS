// Suggestions card of the day view (Task 197, PT-258; PF-114): the routine items due on the day and not yet answered
// (`offeredSuggestions`), each to confirm (one ordinary entry, C-FO-36), edit (opens the routine editor on that item)
// or dismiss (C-FO-37). A suggestion is never an entry, so the day total does not move until a confirm; after an answer
// the card and the day read again (`onChanged`). A second press while one is in flight does nothing; a retry after an
// unconfirmed answer reuses the held operation id (ADR-010). Passed to the day view only when F-031 Scheduled food
// suggestions is enabled, so a build without it carries no code for it (ADR-015). No push or email. Texts through t().
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import type { CivilDate } from '@reps/shared/time';
import {
  multiplyDecimals,
  offeredSuggestions,
  suggestionsFor,
  type RoutineItem,
  type Suggestion,
} from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { FoodSuggestions, RoutineSources } from '@reps/domain-food';
import { Button, LoadingState } from '../../../ui-kit/index.ts';
import { energyText, type FoodContext } from './shared.ts';

export interface SuggestionsCardProps extends FoodContext {
  date: CivilDate;
  /** Changes after each write of the day, so the card reads again. */
  reloadKey: number;
  /** Called after a confirm or a dismiss so the day reads again. */
  onChanged(): void;
  suggestions: FoodSuggestions;
}

function failMessage(error: CommandError<{ kind: string }>): MessageKey {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return 'food.form.unconfirmed';
    case 'unauthenticated':
      return 'auth.expired';
    default:
      return 'error.generic';
  }
}

type Load = { kind: 'loading' } | { kind: 'ready'; sources: RoutineSources } | { kind: 'error' };

/** The energy of the portion the item would log (BR-001: the label value x the portion x the basis factor). */
const portionEnergy = (item: RoutineItem): Decimal =>
  multiplyDecimals(
    multiplyDecimals(item.labelEnergyValue, item.portionQuantity),
    (item.basis === 'per_serving' ? '1' : '0.01') as Decimal,
  );

export function SuggestionsCard(props: SuggestionsCardProps): ReactElement | null {
  const { suggestions, accountId, date, zone, online, nav, reloadKey, onChanged } = props;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    let live = true;
    void suggestions.getRoutineSources({ date, accountId }).then((result) => {
      if (live) setLoad(result.ok ? { kind: 'ready', sources: result.value } : { kind: 'error' });
    });
    return () => {
      live = false;
    };
  }, [suggestions, accountId, date, reloadKey, version]);

  const answer = async (item: Suggestion['item'], action: 'confirm' | 'skip'): Promise<void> => {
    if (inFlight.current) return; // a double tap never sends a second command
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    inFlight.current = true;
    setBusy(`${action}:${item.id}`);
    setMessage(null);
    const key = pendingKey(
      accountId,
      action === 'confirm' ? 'food_confirm_suggestion' : 'food_skip_suggestion',
      item.id,
      date,
    );
    const done =
      action === 'confirm'
        ? await runWithPending(key, { itemId: item.id, date }, (operationId) =>
            suggestions.confirmSuggestion({ itemId: item.id, date, entryZone: zone }, { operationId, accountId }),
          )
        : await runWithPending(key, { itemId: item.id, date }, (operationId) =>
            suggestions.skipSuggestion({ itemId: item.id, date }, { operationId, accountId }),
          );
    inFlight.current = false;
    setBusy(null);
    if (!done.ok) {
      setMessage({ tone: 'error', text: t(failMessage(done.error)) });
      setVersion((n) => n + 1);
      return;
    }
    setVersion((n) => n + 1);
    onChanged();
  };

  if (load.kind === 'loading') return <LoadingState rows={1} />;
  if (load.kind === 'error') return null;
  const due = offeredSuggestions(suggestionsFor(load.sources.items, load.sources.states, date));
  return (
    <section aria-labelledby="food-suggestions-title" className="food__suggestions">
      <h2 id="food-suggestions-title">{t('food.suggestions.heading')}</h2>
      {message ? (
        <p
          role={message.tone === 'error' ? 'alert' : 'status'}
          className={message.tone === 'error' ? 'field__error' : undefined}
        >
          {message.text}
        </p>
      ) : null}
      {due.length > 0 ? (
        <ul className="food__list">
          {due.map(({ item }) => {
            const name = item.foodName ?? t('food.entry.unnamed');
            const summary = `${name} · ${energyText(portionEnergy(item), item.energyUnit)}`;
            return (
              <li key={item.id} className="food__entry">
                <span className="food__entry-text">{summary}</span>
                <Button
                  variant="primary"
                  busy={busy === `confirm:${item.id}`}
                  onPress={() => void answer(item, 'confirm')}
                >
                  {t('food.suggestions.confirm', { name })}
                </Button>
                <a className="link" href={nav.href(nav.routines(item.id))}>
                  {t('food.suggestions.edit', { name })}
                </a>
                <Button variant="secondary" busy={busy === `skip:${item.id}`} onPress={() => void answer(item, 'skip')}>
                  {t('food.suggestions.dismiss', { name })}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <a className="link link--standalone" href={nav.href(nav.routines())}>
        {t('food.suggestions.manage')}
      </a>
    </section>
  );
}
