// Water section of SCR-011 (F-091; screens.md › SCR-011; D-477): the day's water total in millilitres, two quick-add
// amounts and a typed amount, delete with Undo. Owner-only; no goal, no target, no advice. The save is confirmed
// before the total changes, as for food entries (F-004).
import { useCallback, useEffect, useId, useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import {
  Button,
  EmptyState,
  LoadingState,
  MenuButton,
  TextField,
  useToast,
  uniqueNames,
  readFailureText,
  ReadError,
} from '../../../ui-kit/index.ts';
import type { CivilDate } from '@reps/shared/time';
import {
  validateWaterAmount,
  WATER_QUICK_ML,
  type WaterDay,
  type WaterEntry,
  type WaterError,
} from '@reps/domain-food/model';
import { baseCommandMessage, type FoodContext, mlFormat } from './shared.ts';
import './food.css';

function waterMessage(error: CommandError<WaterError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'stale_revision':
      return 'conflict.title';
    case 'invalid':
      return error.field === 'amountMl' ? 'food.water.invalid' : 'error.generic';
    default:
      return 'error.generic';
  }
}

/** `embedded` (the dashboard widget, ADR-053): the widget frame is the titled region, so no second one is drawn. */
export function WaterSection(props: FoodContext & { date: CivilDate; embedded?: boolean }): ReactElement {
  const { data, accountId, date, zone, online } = props;
  const toast = useToast();
  const [day, setDay] = useState<WaterDay | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Cleared by every new action, so each saved amount is announced, also a repeated one.
  const [added, setAdded] = useState(false);
  // The typed amount was refused: the field is marked and described by the message below it.
  const [refused, setRefused] = useState(false);
  const messageId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const inFlight = useRef(false);
  // Rows with a delete or undo on its way: a second tap would report a false conflict.
  const writing = useRef(new Set<string>());

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void data.getWaterDay({ date, accountId }).then((result) => {
      if (!live) return;
      if (result.ok) {
        setDay(result.value);
        setFailed(null);
      } else setFailed({ error: result.error });
    });
    return () => {
      live = false;
    };
  }, [data, accountId, date, attempt]);

  const save = async (ml: number) => {
    if (inFlight.current) return; // a double tap never sends a second command (Task 774)
    setAdded(false);
    setMessage(null);
    setRefused(false);
    if (!online) {
      setMessage(t('error.offlineWrite'));
      return;
    }
    const input = { journalDate: date, amountMl: ml, entryZone: zone };
    inFlight.current = true;
    setBusy(true);
    const saved = await runWithPending(
      pendingKey(accountId, 'food_save_water', date, String(ml)),
      input,
      (operationId) => data.saveWaterEntry(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!saved.ok) {
      setMessage(t(waterMessage(saved.error)));
      return;
    }
    setAmount('');
    setAdded(true);
    reload();
  };

  const submitTyped = () => {
    const parsed = validateWaterAmount(amount);
    if (!parsed.ok) {
      setMessage(t('food.water.invalid'));
      setRefused(true);
      formRef.current?.querySelector('input')?.focus();
      return;
    }
    void save(parsed.value);
  };

  const undo = async (deleted: WaterEntry) => {
    if (writing.current.has(deleted.id)) return;
    writing.current.add(deleted.id);
    const input = { entryId: deleted.id, baseRevision: deleted.revision, deleted: false };
    const restored = await runWithPending(
      pendingKey(accountId, 'food_set_water_deleted', deleted.id, 'undo'),
      input,
      (operationId) => data.deleteWaterEntry(input, { operationId, accountId }),
    );
    writing.current.delete(deleted.id);
    if (!restored.ok) setMessage(t(waterMessage(restored.error)));
    reload();
  };

  const remove = async (entry: WaterEntry) => {
    setAdded(false);
    setMessage(null);
    setRefused(false);
    if (!online) {
      setMessage(t('error.offlineWrite'));
      return;
    }
    if (writing.current.has(entry.id)) return;
    writing.current.add(entry.id);
    const input = { entryId: entry.id, baseRevision: entry.revision, deleted: true };
    const deleted = await runWithPending(
      pendingKey(accountId, 'food_set_water_deleted', entry.id, 'delete'),
      input,
      (operationId) => data.deleteWaterEntry(input, { operationId, accountId }),
    );
    writing.current.delete(entry.id);
    if (!deleted.ok) {
      setMessage(t(waterMessage(deleted.error)));
      return;
    }
    toast.show({
      tone: 'info',
      text: t('food.water.deleted'),
      action: { label: t('action.undoDelete'), onPress: () => void undo({ ...entry, ...deleted.value }) },
    });
    reload();
  };

  // Equal amounts get an ordinal, so no two row menus share a name.
  const amounts = uniqueNames((day?.entries ?? []).map((entry) => mlFormat.format(entry.amountMl)));

  const Frame = props.embedded ? 'div' : 'section';
  const Title = props.embedded ? 'h3' : 'h2';
  return (
    <Frame className="food__section" {...(props.embedded ? {} : { 'aria-labelledby': 'food-water-title' })}>
      <Title id="food-water-title" className={props.embedded ? 'visually-hidden' : 'food__section-title'}>
        {t('food.water.title')}
      </Title>
      {day && day.entries.length > 0 ? (
        <p className="food__totals">{t('food.water.total', { ml: mlFormat.format(day.totalMl) })}</p>
      ) : null}
      <div className="food__row">
        {WATER_QUICK_ML.map((ml) => (
          <Button key={ml} variant="secondary" busy={busy} onPress={() => void save(ml)}>
            {t('food.water.quick', { ml: String(ml) })}
          </Button>
        ))}
      </div>
      <form
        ref={formRef}
        className="food__row"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submitTyped();
        }}
      >
        <TextField
          label={t('food.water.amount')}
          inputMode="numeric"
          value={amount}
          onChange={setAmount}
          {...(refused && message ? { invalid: true, describedBy: messageId } : {})}
        />
        <Button variant="secondary" type="submit" busy={busy}>
          {t('food.water.add')}
        </Button>
      </form>
      {message ? (
        <p id={messageId} role="alert" className="field__error">
          {message}
        </p>
      ) : null}
      <p role="status">{added ? t('food.water.added') : ''}</p>
      {day === null && !failed ? <LoadingState rows={2} /> : null}
      {failed ? (
        <ReadError
          text={readFailureText(failed.error)}
          onRetry={() => {
            setFailed(null);
            reload();
          }}
        />
      ) : null}
      {day && day.entries.length === 0 ? <EmptyState text={t('food.water.empty')} /> : null}
      {day && day.entries.length > 0 ? (
        <ul className="food__list">
          {day.entries.map((entry, index) => {
            const label = t('food.water.row', { ml: mlFormat.format(entry.amountMl) });
            return (
              <li key={entry.id} className="food__entry">
                <span className="food__entry-text">{label}</span>
                <MenuButton
                  label={t('food.water.menu', { ml: amounts[index] ?? '' })}
                  items={[{ label: t('action.delete'), tone: 'danger' as const, onSelect: () => void remove(entry) }]}
                />
              </li>
            );
          })}
        </ul>
      ) : null}
    </Frame>
  );
}
