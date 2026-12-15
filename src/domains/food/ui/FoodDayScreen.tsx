// SCR-011 Food day (F-017; screens.md): the client's entries of one journal date with the logged-energy total per unit
// ("coverage not confirmed", D-308; no combined kcal+kJ figure, D-302), delete with Undo until leaving (D-342), and the
// add menu. The totals come from the server's owner-only view over unrounded values (BR-012, D-409) and are rounded
// once for display (BR-006). Offline: the loaded day stays (also on a revisit, G-028), writes show the offline message (F-017 E2, D-345).
import { useCallback, useEffect, useId, useRef, useState, type ComponentType, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { pendingKey, runWithPending } from '../../../platform/commands/index.ts';
import { readCache } from '../../../platform/read-cache/index.ts';
import {
  Button,
  ConfirmDialog,
  DateStepper,
  EmptyState,
  ErrorState,
  Icon,
  ListRow,
  LoadingState,
  MenuButton,
  StatusTag,
  TextField,
  useToast,
} from '../../../ui-kit/index.ts';
import { parseCivilDate, type CivilDate } from '../../../shared/time.ts';
import { formatDayTotals } from '../model/index.ts';
import type { DayTotals, FoodEntry } from '../model/types.ts';
import type { FoodDay } from '../data/index.ts';
import { MacroTotals } from './MacroTotals.tsx';
import { commandMessage, energyText, entriesText, entryName, portionText, type FoodContext } from './shared.ts';
import './food.css';

export interface FoodDayScreenProps extends FoodContext {
  date: CivilDate;
  /** The add-menu items of the enabled features (CMP-104 reads no flag, RV3-025). */
  addItems: ReadonlyArray<'label' | 'energyOnly'>;
  /** Copy (F-032) is offered only when enabled. */
  canCopy: boolean;
  /**
   * The water section (F-091) and the fasting section (F-092), passed only when the feature is enabled so a disabled
   * build carries no code for them (ADR-015, T-201).
   */
  WaterSlot?: ComponentType<FoodContext & { date: CivilDate }> | undefined;
  FastingSlot?: ComponentType<FoodContext> | undefined;
  /**
   * Goal progress (F-093), nutrient totals (F-094) and target progress (F-095), each passed only when its feature is
   * enabled. `reloadKey` changes after each write so a slot reads again.
   */
  GoalSlot?: ComponentType<FoodContext & { date: CivilDate; totals: DayTotals | null; reloadKey: number }> | undefined;
  NutrientSlot?: ComponentType<FoodContext & { date: CivilDate; reloadKey: number }> | undefined;
  TargetSlot?: ComponentType<FoodContext & { date: CivilDate; reloadKey: number }> | undefined;
}

/** CMP-100 DayTotals: nothing numeric for a day with no entries (AC-F017-05). */
export function DayTotalsLines({ totals }: { totals: DayTotals }): ReactElement | null {
  const lines = formatDayTotals(totals);
  if (lines.length === 0) return null;
  const count = lines.reduce((n, line) => n + line.entryCount, 0);
  const kcal = lines.find((line) => line.unit === 'kcal');
  const kj = lines.find((line) => line.unit === 'kJ');
  return (
    <>
      <p className="food__totals">
        {kcal
          ? t('food.day.total', { kcal: kcal.displayTotal, entries: entriesText(count) })
          : t('food.day.totalKjOnly', { kj: kj?.displayTotal ?? '', entries: entriesText(count) })}
      </p>
      {kcal && kj ? <p className="food__totals">{t('food.day.totalKj', { kj: kj.displayTotal })}</p> : null}
    </>
  );
}

/** CMP-104 AddFoodMenu: a menu-style popover with the entry routes; Escape and a tap outside close it. */
export function AddFoodMenu(props: FoodContext & { date: CivilDate; items: FoodDayScreenProps['addItems'] }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { nav, date, items } = props;

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: Event) => {
      if (wrapRef.current && event.target instanceof Node && !wrapRef.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="food__add" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="btn btn--primary"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="btn__label">{t('journal.addFood')}</span>
        <span className={open ? 'food__chevron food__chevron--open' : 'food__chevron'}>
          <Icon name="chevron-right" />
        </span>
      </button>
      {open ? (
        <ul id={listId} className="menu food__add-menu food__menu-items">
          {items.includes('label') ? (
            <li>
              <a className="menu__item" href={nav.href(nav.add({ date }))}>
                {t('food.add.label')}
              </a>
            </li>
          ) : null}
          {items.includes('energyOnly') ? (
            <li>
              <a className="menu__item" href={nav.href(nav.energy(date))}>
                {t('food.add.energyOnly')}
              </a>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

/** CMP-101 FoodEntryList (editable on SCR-011). */
function EntryRow(props: {
  entry: FoodEntry;
  ctx: FoodContext;
  canCopy: boolean;
  onDelete(entry: FoodEntry): void;
}): ReactElement {
  const { entry, ctx, canCopy, onDelete } = props;
  const name = entryName(entry);
  const portion = portionText(entry);
  const meta = [portion, energyText(entry.energyValue, entry.energyUnit)].filter(Boolean).join(' · ');
  const items = [
    { label: t('action.edit'), onSelect: () => ctx.nav.go(ctx.nav.edit(entry.id)) },
    ...(canCopy ? [{ label: t('food.entry.copy'), onSelect: () => ctx.nav.go(ctx.nav.add({ copy: entry.id })) }] : []),
    { label: t('action.delete'), tone: 'danger' as const, onSelect: () => onDelete(entry) },
  ];
  return (
    <li className="food__entry">
      <ListRow
        to={ctx.nav.href(ctx.nav.entry(entry.id))}
        title={name}
        meta={meta}
        trailing={
          <>
            {entry.route === 'energy_only' ? <StatusTag tone="neutral" text={t('food.entry.energyOnly')} /> : null}
            <MenuButton label={t('food.entry.menu', { name })} items={items} />
          </>
        }
      />
    </li>
  );
}

const dayCacheKey = (date: CivilDate): string => `food-day:${date}`;

type Load = { kind: 'loading' } | { kind: 'ready'; day: FoodDay } | { kind: 'error' } | { kind: 'offline' };

export function FoodDayScreen(props: FoodDayScreenProps): ReactElement {
  const { data, accountId, nav, date, today, online } = props;
  const toast = useToast();
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [confirm, setConfirm] = useState<FoodEntry | null>(null);
  const [writeError, setWriteError] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${t('food.day.title')} · ${t('shell.wordmark')}`;
  }, []);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void data.getFoodDay({ date, accountId }).then((day) => {
      if (!live) return;
      if (day.ok) {
        readCache.set(accountId, dayCacheKey(date), day.value);
        setLoad({ kind: 'ready', day: day.value });
      }
      // The last loaded day stays visible offline (F-017 E2), also after leaving and revisiting it (G-028: the
      // session's in-memory copy); a day never loaded in this session says so.
      else if (day.error.kind === 'offline') {
        const cached = readCache.get<FoodDay>(accountId, dayCacheKey(date));
        setLoad((prev) =>
          prev.kind === 'ready' ? prev : cached ? { kind: 'ready', day: cached } : { kind: 'offline' },
        );
      } else setLoad({ kind: 'error' });
    });
    return () => {
      live = false;
    };
  }, [data, accountId, date, attempt]);

  const undo = useCallback(
    async (deleted: FoodEntry) => {
      const input = { entryId: deleted.id, baseRevision: deleted.revision };
      const restored = await runWithPending(
        pendingKey(accountId, 'food_set_entry_deleted', deleted.id, 'undo'),
        input,
        (operationId) => data.undoDeleteFoodEntry(input, { operationId, accountId }),
      );
      if (!restored.ok) setWriteError(t(commandMessage(restored.error)));
      reload();
    },
    [data, accountId, reload],
  );

  const remove = async (entry: FoodEntry) => {
    setConfirm(null);
    setWriteError(null);
    const input = { entryId: entry.id, baseRevision: entry.revision };
    const deleted = await runWithPending(
      pendingKey(accountId, 'food_set_entry_deleted', entry.id, 'delete'),
      input,
      (operationId) => data.deleteFoodEntry(input, { operationId, accountId }),
    );
    if (!deleted.ok) {
      setWriteError(t(commandMessage(deleted.error)));
      return;
    }
    toast.show({
      tone: 'info',
      text: t('food.deleted'),
      action: { label: t('action.undoDelete'), onPress: () => void undo(deleted.value) },
    });
    reload();
  };

  const go = (d: CivilDate) => nav.go(nav.day(d), { replace: true });

  return (
    <div className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {t('food.day.title')}
      </h1>
      <DateStepper mode="day" value={date} today={today} onChange={go} />
      <div className="food__row">
        <TextField
          label={t('date.pick')}
          type="date"
          value={date}
          onChange={(raw) => {
            const picked = parseCivilDate(raw);
            if (picked.ok) go(picked.value);
          }}
        />
        {date !== today ? (
          <Button variant="secondary" onPress={() => go(today)}>
            {t('date.today')}
          </Button>
        ) : null}
      </div>
      {load.kind === 'loading' ? (
        <div className="card" aria-hidden="true">
          <span className="skeleton skeleton--title" />
        </div>
      ) : null}
      {load.kind === 'ready' && load.day.entries.length > 0 ? (
        <div className="card">
          <DayTotalsLines totals={load.day.totals} />
          <MacroTotals {...props} reloadKey={attempt} />
        </div>
      ) : null}
      {props.GoalSlot ? (
        <props.GoalSlot {...props} totals={load.kind === 'ready' ? load.day.totals : null} reloadKey={attempt} />
      ) : null}
      {props.NutrientSlot && load.kind === 'ready' ? <props.NutrientSlot {...props} reloadKey={attempt} /> : null}
      {props.TargetSlot && load.kind === 'ready' ? <props.TargetSlot {...props} reloadKey={attempt} /> : null}
      <AddFoodMenu {...props} items={props.addItems} />
      {writeError ? <ErrorState text={writeError} /> : null}
      {load.kind === 'loading' ? <LoadingState rows={3} /> : null}
      {load.kind === 'error' ? <ErrorState onRetry={reload} /> : null}
      {load.kind === 'offline' ? <EmptyState text={t('food.day.offlineNotLoaded')} /> : null}
      {load.kind === 'ready' && load.day.entries.length === 0 ? <EmptyState text={t('food.day.empty')} /> : null}
      {load.kind === 'ready' && load.day.entries.length > 0 ? (
        <ul className="food__list">
          {load.day.entries.map((entry) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              ctx={props}
              canCopy={props.canCopy}
              onDelete={(e) => {
                setWriteError(null);
                // Offline: refused before any request (D-345, UIAC-SCR011-05).
                if (!online) setWriteError(t('error.offlineWrite'));
                else setConfirm(e);
              }}
            />
          ))}
        </ul>
      ) : null}
      {props.WaterSlot ? <props.WaterSlot {...props} /> : null}
      {props.FastingSlot ? <props.FastingSlot {...props} /> : null}
      <ConfirmDialog
        open={confirm !== null}
        title={t('food.delete.title')}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          if (confirm) void remove(confirm);
        }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
