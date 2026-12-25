// Repeat dialog (Task 80, PT-005; BR-049, BR-014, C-FO-34; SCR-014 action). The person picks the destination dates of
// a repeat, sees every chosen date and how many entries will be created, and saves only on Confirm (BR-049: nothing is
// stored before Confirm; Cancel stores nothing). At most 7 dates, on any dates, not the source's own day: the eighth
// pick is blocked, never cut (QG-15). Confirm sends one command with an operation id through the pending store, so a
// double tap saves once and a failed or unconfirmed save keeps the chosen dates and retries with the same id (BR-019).
// An energy-only source is repeated as is (D-513).
import { useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { Button, Dialog, TextField, useFocusAfterRemoval, useFocusRefusal } from '../../../ui-kit/index.ts';
import type { RepeatError } from '@reps/domain-food/data';
import { addRepeatDate, type FoodEntry, REPEAT_MAX_DATES, type RepeatDateProblem } from '@reps/domain-food/model';
import { commandMessage, type FoodContext } from './shared.ts';
import './food.css';

export interface RepeatEntryDialogProps extends FoodContext {
  open: boolean;
  /** The source entry; its own journal date cannot be picked. */
  entry: FoodEntry;
  onClose: () => void;
  /** After a confirmed save: the entries created, one per date. */
  onRepeated: (created: FoodEntry[]) => void;
}

const PROBLEM_KEY: Record<RepeatDateProblem, MessageKey> = {
  source_day: 'food.repeat.sameDay',
  duplicate: 'food.repeat.duplicate',
  too_many: 'food.repeat.limit',
};

const limitText = t('food.repeat.limit', { max: String(REPEAT_MAX_DATES) });
const say = (key: MessageKey): string => (key === 'food.repeat.limit' ? limitText : t(key));

function repeatMessage(error: CommandError<RepeatError>): MessageKey {
  if (error.kind === 'invalid' && error.field === 'dates') {
    if (error.code === 'too_many') return 'food.repeat.limit';
    if (error.code === 'duplicate') return 'food.repeat.duplicate';
    return 'food.repeat.none';
  }
  return commandMessage(error as Exclude<CommandError<RepeatError>, { field: 'dates' }>);
}

export function RepeatEntryDialog(props: RepeatEntryDialogProps): ReactElement | null {
  const { open, entry, data, accountId, online, onClose, onRepeated } = props;
  const [dates, setDates] = useState<CivilDate[]>([]);
  const [picked, setPicked] = useState('');
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const full = dates.length >= REPEAT_MAX_DATES;
  const [box, refused] = useFocusRefusal<HTMLDivElement>();
  const watchRemoval = useFocusAfterRemoval();
  const refuse = (key: MessageKey) => {
    setProblem(key);
    refused();
  };

  const add = () => {
    setMessage(null);
    const date = parseCivilDate(picked);
    if (!date.ok) {
      refuse('food.repeat.pickDate');
      return;
    }
    const next = addRepeatDate(dates, entry.journalDate, date.value);
    if (!next.ok) {
      refuse(PROBLEM_KEY[next.error]);
      return;
    }
    setDates(next.value);
    setPicked('');
    setProblem(null);
  };

  const confirm = async () => {
    if (inFlight.current || dates.length === 0) return;
    setMessage(null);
    if (!online) {
      setMessage('error.offlineWrite');
      return;
    }
    inFlight.current = true;
    setSaving(true);
    const input = { sourceId: entry.id, dates };
    const key = pendingKey(accountId, 'food_repeat_entry', entry.id);
    const result = await runWithPending(key, input, (operationId) =>
      data.repeatFoodEntry(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setSaving(false);
    if (result.ok) {
      setDates([]);
      onRepeated(result.value);
    } else setMessage(repeatMessage(result.error));
  };

  const count =
    dates.length === 1 ? t('food.repeat.countOne') : t('food.repeat.countMany', { n: String(dates.length) });

  return (
    <Dialog
      title={t('food.repeat.title')}
      open={open}
      onClose={onClose}
      footer={
        <div className="food__actions">
          <Button variant="secondary" onPress={onClose}>
            {t('action.cancel')}
          </Button>
          <Button
            variant="primary"
            busy={saving}
            onPress={() => void confirm()}
            {...(dates.length === 0 ? { blockedReason: t('food.repeat.none') } : {})}
          >
            {t('food.repeat.confirm')}
          </Button>
        </div>
      }
    >
      <p>{t('food.repeat.intro', { max: String(REPEAT_MAX_DATES) })}</p>
      <div ref={box} style={{ display: 'contents' }}>
        <TextField
          label={t('food.repeat.date')}
          type="date"
          value={picked}
          readOnly={full || saving}
          onChange={(value) => {
            setPicked(value);
            setProblem(null);
          }}
          {...(full ? { hint: limitText } : {})}
          {...(problem ? { error: say(problem) } : {})}
        />
      </div>
      <Button variant="secondary" onPress={add} {...(full ? { blockedReason: limitText } : {})}>
        {t('food.repeat.add')}
      </Button>
      <h3>{t('food.repeat.chosen')}</h3>
      {dates.length === 0 ? (
        <p>{t('food.repeat.none')}</p>
      ) : (
        <ul className="food__list">
          {dates.map((date) => (
            <li key={date} className="food__entry">
              <span className="food__entry-text">{formatCivilDate(date, 'short')}</span>
              {saving ? null : (
                <button
                  type="button"
                  className="btn btn--text"
                  onClick={(event) => {
                    watchRemoval(event.currentTarget.closest('li'), () => box.current?.querySelector('input') ?? null);
                    setDates((all) => all.filter((d) => d !== date));
                  }}
                >
                  <span className="btn__label">
                    {t('food.repeat.remove', { date: formatCivilDate(date, 'short') })}
                  </span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <output aria-live="polite">{dates.length === 0 ? '' : count}</output>
      {message ? (
        <p role="alert" className="field__error">
          {say(message)}
        </p>
      ) : null}
    </Dialog>
  );
}
