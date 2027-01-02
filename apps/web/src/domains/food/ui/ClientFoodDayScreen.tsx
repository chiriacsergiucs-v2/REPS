// SCR-045 Client food day (trainer; F-090, F-017, F-021; screens.md): one journal date of a client whose nutrition is
// shared, as an entry list with each entry's own value and unit and **no** total, count or average (BR-025, BR-048,
// AC-F090-07). The database decides what is readable (C-FO-08); the container passes the server-confirmed nutrition
// state, so a category that is not shared (or was revoked) shows the denied state and sends no entry request. Offline:
// nothing from cache (UI-D09, ADR-011).
import { useCallback, useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import {
  BackControl,
  DateStepper,
  DeniedState,
  EmptyState,
  ListRow,
  LoadingState,
  StatusTag,
  ReadError,
} from '../../../ui-kit/index.ts';
import type { FoodTrainerDayReviews, FoodTrainerReads } from '@reps/domain-food';
import { entryTime, type FoodEntry } from '@reps/domain-food/model';
import { energyText, entryName, portionText } from './shared.ts';
import type { TrainerGoalFormProps } from './TrainerGoalForm.tsx';
import { ClientDayReviewMark } from './DayReview.tsx';
import './food.css';

export interface ClientFoodDayScreenProps {
  data: FoodTrainerReads;
  clientId: AccountId;
  /** The trainer's private label for the client (D-318). */
  label: string;
  date: CivilDate;
  today: CivilDate;
  online: boolean;
  /** The server-confirmed nutrition grant of the pair (C-CO-12). */
  nutritionShared: boolean;
  /** Ready href of SCR-042, for the denied state. */
  backHref: string;
  onDate(date: CivilDate): void;
  /** "Înapoi" to SCR-042 (UI-D22). */
  onBack(): void;
  /** The signed-in trainer (operation ids and pending keys are per account). */
  accountId?: AccountId | undefined;
  /** The goal form (F-093), passed only when the feature is enabled (ADR-015). Shown only while nutrition is shared. */
  GoalSlot?: ComponentType<TrainerGoalFormProps> | undefined;
  /** The client's reviewed mark (F-039), passed only when the feature is enabled (ADR-015). */
  reviews?: FoodTrainerDayReviews | undefined;
}

/** An answer for one request key (date and attempt); another key reads as loading, so a new day never shows the last. */
type Load = { key: string } & ({ kind: 'loading' } | { kind: 'ready'; entries: FoodEntry[] } | { kind: 'error' });

export function ClientFoodDayScreen(props: ClientFoodDayScreenProps): ReactElement {
  const { data, clientId, label, date, today, online, nutritionShared, backHref, onDate } = props;
  const [answer, setAnswer] = useState<Load>({ key: '', kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const key = `${date}|${attempt}`;
  const load: Load = answer.key === key ? answer : { key, kind: 'loading' };
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const title = t('tfood.title', { label });
  // A denied or offline screen forgets the answer: a re-share or reconnect never shows the old rows (BR-024).
  if ((!nutritionShared || !online) && answer.key !== '') setAnswer({ key: '', kind: 'loading' });

  useEffect(() => {
    document.title = `${title} · ${t('shell.wordmark')}`;
  }, [title]);

  useEffect(() => {
    if (!nutritionShared || !online) return;
    let live = true;
    const asked = `${date}|${attempt}`;
    void data.getClientFoodDay({ clientId, date }).then((found) => {
      if (!live) return;
      setAnswer(found.ok ? { key: asked, kind: 'ready', entries: found.value } : { key: asked, kind: 'error' });
    });
    return () => {
      live = false;
    };
  }, [data, clientId, date, nutritionShared, online, attempt]);

  return (
    <div className="screen food food--client">
      {/* The denied state brings its own way back. */}
      {nutritionShared ? <BackControl label={t('action.back')} onPress={props.onBack} /> : null}
      <h1 tabIndex={-1} className="screen__title">
        {title}
      </h1>
      <div className="food__stepper">
        <DateStepper mode="day" value={date} today={today} onChange={onDate} />
      </div>
      {props.reviews && nutritionShared && online ? (
        <ClientDayReviewMark key={[clientId, date].join('|')} reviews={props.reviews} clientId={clientId} date={date} />
      ) : null}
      {!nutritionShared ? (
        <DeniedState backTo={backHref} />
      ) : !online ? (
        <EmptyState text={t('client.offline')} />
      ) : load.kind === 'loading' ? (
        <LoadingState rows={2} />
      ) : load.kind === 'error' ? (
        <ReadError text={t('error.generic')} onRetry={reload} />
      ) : load.entries.length === 0 ? (
        <EmptyState text={t('food.day.empty')} />
      ) : (
        <div className="food__card">
          <ul className="food__list">
            {load.entries.map((entry) => (
              <li key={entry.id} className="food__entry">
                <ListRow
                  title={entryName(entry)}
                  meta={[entryTime(entry), portionText(entry), energyText(entry.energyValue, entry.energyUnit)]
                    .filter(Boolean)
                    .join(' · ')}
                />
                {entry.route === 'energy_only' ? <StatusTag tone="neutral" text={t('food.entry.energyOnly')} /> : null}
              </li>
            ))}
          </ul>
        </div>
      )}
      {props.GoalSlot && props.accountId && nutritionShared && online ? (
        <props.GoalSlot data={data} accountId={props.accountId} clientId={clientId} today={today} online={online} />
      ) : null}
    </div>
  );
}
