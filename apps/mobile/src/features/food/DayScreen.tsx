// The native food day (F-017 Food journal day view and daily totals; web: SCR-011): the entries of one journal date, the
// logged-energy total per unit ("coverage not confirmed", D-308; no combined kcal+kJ figure, D-302), the goal progress
// (F-093), delete with Undo until leaving (D-342) and the add routes. The totals are the server's owner-only view over
// unrounded values (BR-012, D-409), rounded once for display (BR-006) by the same `formatDayTotals` as the web, so the day
// totals equal the web's for the same input. Offline: the loaded day stays, writes show the offline message (D-345).
import { t, uniqueNames } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import {
  entryTime,
  foodData,
  formatDayTotals,
  formatEnergy,
  goalProgress,
  resolveGoal,
  type DayTotals,
  type FoodDay,
  type FoodEntry,
  type FoodGoal,
  type MealSlot,
} from '@reps/domain-food';
import type { CivilDate } from '@reps/shared/time';
import {
  AppText,
  BottomSheet,
  Button,
  Card,
  HeroImage,
  IconButton,
  List,
  ListRow,
  MenuButton,
  ProgressRing,
  Screen,
  StatusBanner,
  TextButton,
  useTheme,
} from '@reps/ui-native';
import { PullToRefresh } from '../PullToRefresh.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { endsAccess } from '../use-foreground.ts';
import { useRefocus } from '../use-refocus.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { foodRoutes } from '../routes.ts';
import {
  FEATURE_F_005,
  FEATURE_F_014,
  FEATURE_F_015,
  FEATURE_F_038,
  FEATURE_F_039,
  FEATURE_F_094,
  FEATURE_F_103,
  FEATURE_F_106,
  FEATURE_F_124,
} from '../feature-constants.ts';
import { MealTargetLines } from './MealTargetsSection.tsx';
import { MealMovePanel } from './MealMovePanel.tsx';
import { MealSlotsSection } from './MealSlotsSection.tsx';
import { MacroTotals, NutrientTotals, TargetProgress } from './DaySections.tsx';
import { FastingSection } from './FastingSection.tsx';
import { loadedDays } from './loaded-days.ts';
import { MoreLinks } from './MoreLinks.tsx';
import { WaterSection } from './WaterSection.tsx';
import { DayStepper } from './DayStepper.tsx';
import { DayReview } from './DayReview.tsx';
import { DayReference } from './DayReference.tsx';
import { commandMessage, energyText, entriesText, entryName, entrySubtitle } from './shared.ts';
import { LoadingLine } from '../ui.tsx';

/** The day's energy lines: nothing numeric for a day with no entries (AC-F017-05). */
export function DayTotalsLines({ totals }: { totals: DayTotals }) {
  const theme = useTheme();
  const lines = formatDayTotals(totals);
  if (lines.length === 0) return null;
  const count = lines.reduce((n, line) => n + line.entryCount, 0);
  const kcal = lines.find((line) => line.unit === 'kcal');
  const kj = lines.find((line) => line.unit === 'kJ');
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText weight="700">
        {kcal
          ? t('food.day.total', { kcal: kcal.displayTotal, entries: entriesText(count) })
          : t('food.day.totalKjOnly', { kj: kj?.displayTotal ?? '', entries: entriesText(count) })}
      </AppText>
      {kcal && kj ? <AppText>{t('food.day.totalKj', { kj: kj.displayTotal })}</AppText> : null}
    </View>
  );
}

/** F-093: the day's logged energy against the person's own goal and, labelled, a trainer's; nothing is converted (D-302). */
function GoalLines({ goals, date, totals }: { goals: FoodGoal[]; date: CivilDate; totals: DayTotals }) {
  const theme = useTheme();
  const lines = (['client', 'trainer'] as const).flatMap((setBy) => {
    const goal = resolveGoal({ goals, date, setBy });
    const progress = goal ? goalProgress({ goal, totals }) : null;
    if (!goal || !progress) return [];
    const text = t('food.progress.goal', {
      logged: formatEnergy(progress.total),
      goal: energyText(goal.energy.value, goal.energy.unit),
    });
    const fraction = Number(progress.total) / Number(progress.goal);
    return [{ setBy, fraction, text: setBy === 'trainer' ? [t('food.goals.trainerLabel'), text].join(' ') : text }];
  });
  return (
    <>
      {lines.map(({ setBy, fraction, text }) => (
        <View key={setBy} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
          <ProgressRing size={72} fraction={fraction} tone={setBy === 'trainer' ? 'brand' : 'accent'} />
          <AppText shrink>{text}</AppText>
        </View>
      ))}
    </>
  );
}

type Load =
  | { kind: 'loading' }
  | { kind: 'ready'; day: FoodDay }
  | { kind: 'error'; error: { readonly kind: string } }
  | { kind: 'offline' };

type Notice = { key: string; error: string | null; undo: FoodEntry | null };

export function FoodDayScreen({ date, onDate }: { date: CivilDate | null; onDate: (date: CivilDate) => void }) {
  const theme = useTheme();
  const { accountId, online, today } = useJournalContext();
  const shown = date ?? today;
  // The result is stored with the date and account it belongs to; another key reads as loading (no stale day).
  const [stored, setStored] = useState<{ key: string; load: Load }>({ key: '', load: { kind: 'loading' } });
  const viewKey = `${accountId ?? ''}:${shown}`;
  const load: Load = stored.key === viewKey ? stored.load : { kind: 'loading' };
  const [goals, setGoals] = useState<FoodGoal[]>([]);
  const [goalsError, setGoalsError] = useState<{ readonly kind: string } | null>(null);
  // `background`: the last read followed a return to the app, so its passing failure keeps what is shown.
  const [{ attempt, background }, setReading] = useState({ attempt: 0, background: false });
  const readAgain = useCallback(
    (fromBackground: boolean) => setReading((r) => ({ attempt: r.attempt + 1, background: fromBackground })),
    [],
  );
  // Back from an entry, goals or another tab: read the day again (Task 777).
  useRefocus(readAgain);
  // The write error and the Undo row belong to the date they were made on: another date does not show them, and they
  // do not come back (D-342).
  const [notice, setNotice] = useState<Notice>({ key: viewKey, error: null, undo: null });
  if (notice.key !== viewKey) setNotice({ key: viewKey, error: null, undo: null });
  const { error: writeError, undo } = notice.key === viewKey ? notice : { error: null, undo: null };
  // An answer that arrives after the date changed changes nothing on the new date.
  const note = useCallback(
    (change: Partial<Omit<Notice, 'key'>>) => setNotice((n) => (n.key === viewKey ? { ...n, ...change } : n)),
    [viewKey],
  );
  const setWriteError = (error: string | null) => note({ error });
  const setUndo = (entry: FoodEntry | null) => note({ undo: entry });
  const [slots, setSlots] = useState<ReadonlyArray<MealSlot>>([]);
  const [moving, setMoving] = useState<FoodEntry['id'] | null>(null);
  const [adding, setAdding] = useState(false);
  const reload = useCallback(() => readAgain(false), [readAgain]);
  const [restoring, restoreOnce] = useSingleFlight();
  // Pull to refresh: the sections with their own reads follow `pull`; the spinner waits for the day and the goals.
  const [pull, setPull] = useState(0);
  const pulled = useRef<(() => void)[]>([]);
  const refresh = () =>
    new Promise<void>((resolve) => {
      pulled.current.push(resolve);
      setPull((n) => n + 1);
      reload();
    });
  // The water total feeds the target progress: a water change reloads the sections that read it (Task 745).
  const [waterKey, setWaterKey] = useState(0);
  const waterChanged = useCallback(() => {
    setWaterKey((n) => n + 1);
    // After a change a failed read must not keep the old total.
    setReading((r) => (r.background ? { ...r, background: false } : r));
  }, []);

  useEffect(() => {
    if (accountId === null) return;
    let live = true;
    const key = `${accountId}:${shown}`;
    const dayRead = foodData.getFoodDay({ date: shown, accountId }).then((day) => {
      if (!live) return;
      if (day.ok) {
        loadedDays.set(key, day.value);
        setStored({ key, load: { kind: 'ready', day: day.value } });
      } else if (day.error.kind === 'offline') {
        const cached = loadedDays.get(key);
        setStored((prev) =>
          prev.key === key && prev.load.kind === 'ready'
            ? prev
            : { key, load: cached ? { kind: 'ready', day: cached } : { kind: 'offline' } },
        );
      } else {
        const keeps = background && !endsAccess(day.error);
        const next = { key, load: { kind: 'error' as const, error: day.error } };
        setStored((prev) => (keeps && prev.key === key && prev.load.kind === 'ready' ? prev : next));
      }
    });
    const goalsRead = foodData.getGoals().then((result) => {
      if (!live) return;
      // A failed read keeps the goals read before and says so.
      if (result.ok) setGoals(result.value);
      if (result.ok || !background || endsAccess(result.error)) setGoalsError(result.ok ? null : result.error);
    });
    void Promise.all([dayRead, goalsRead]).then(() => {
      if (live) for (const done of pulled.current.splice(0)) done();
    });
    return () => {
      live = false;
    };
  }, [accountId, shown, attempt, background]);

  if (accountId === null) return null;

  const restore = async (deleted: FoodEntry) => {
    setWriteError(null);
    const input = { entryId: deleted.id, baseRevision: deleted.revision };
    const restored = await runWithPending(
      pendingKey(accountId, 'food_set_entry_deleted', deleted.id, 'undo'),
      input,
      (operationId) => foodData.undoDeleteFoodEntry(input, { operationId, accountId }),
    );
    if (restored.ok) setUndo(null);
    else setWriteError(t(commandMessage(restored.error)));
    reload();
  };

  const remove = async (entry: FoodEntry) => {
    setWriteError(null);
    const input = { entryId: entry.id, baseRevision: entry.revision };
    const deleted = await runWithPending(
      pendingKey(accountId, 'food_set_entry_deleted', entry.id, 'delete'),
      input,
      (operationId) => foodData.deleteFoodEntry(input, { operationId, accountId }),
    );
    if (!deleted.ok) return setWriteError(t(commandMessage(deleted.error)));
    setUndo({ ...entry, ...deleted.value });
    AccessibilityInfo.announceForAccessibility(t('food.deleted'));
    reload();
  };

  const confirmDelete = (entry: FoodEntry) => {
    // Offline: refused before any request (D-345, UIAC-SCR011-05). A repeat changes no state, so it is spoken here.
    if (!online) {
      const refused = t('error.offlineWrite');
      if (writeError === refused) AccessibilityInfo.announceForAccessibility(refused);
      return setWriteError(refused);
    }
    setWriteError(null);
    Alert.alert(t('food.delete.title'), undefined, [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('action.delete'), style: 'destructive', onPress: () => void remove(entry) },
    ]);
  };

  const day = load.kind === 'ready' ? load.day : null;
  const addWays = [
    ...(FEATURE_F_005 && FEATURE_F_014
      ? [{ label: t('food.catalog.search.open'), open: () => foodRoutes.search(shown) }]
      : []),
    ...(FEATURE_F_015 && FEATURE_F_005 && FEATURE_F_014
      ? [{ label: t('food.scan.open'), open: () => foodRoutes.scan(shown) }]
      : []),
    { label: t('food.add.label'), open: () => foodRoutes.addLabel(shown) },
    { label: t('food.add.energyOnly'), open: () => foodRoutes.addEnergy(shown) },
  ];
  const names = uniqueNames((day?.entries ?? []).map(entryName));
  return (
    <Screen scroll refreshControl={<PullToRefresh onRefresh={refresh} />}>
      <HeroImage art="mancare" variant="thumb" />
      <AppText color="muted">{t('food.day.eyebrow')}</AppText>
      <AppText variant="title">{t('food.day.title')}</AppText>
      <DayStepper date={shown} today={today} onChange={onDate} />
      {day ? (
        <Card>
          <DayTotalsLines totals={day.totals} />
          <GoalLines goals={goals} date={shown} totals={day.totals} />
        </Card>
      ) : null}
      {day && goalsError ? <RetryBlock error={goalsError} onRetry={reload} /> : null}
      <Button icon="plus" label={t('journal.addFood')} onPress={() => setAdding(true)} />
      <BottomSheet
        open={adding}
        title={t('journal.addFood')}
        onClose={() => setAdding(false)}
        footer={<Button label={t('action.close')} variant="secondary" onPress={() => setAdding(false)} />}
      >
        {addWays.map((way) => (
          <Button
            key={way.label}
            variant="secondary"
            label={way.label}
            onPress={() => {
              setAdding(false);
              way.open();
            }}
          />
        ))}
      </BottomSheet>
      {/* One row per meal with its two ways to add, named in full for a screen reader. */}
      {FEATURE_F_038 ? (
        <List>
          {slots.map((slot) => (
            <View
              key={slot.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: theme.spacing.space1,
                paddingLeft: theme.spacing.space4,
                paddingRight: theme.spacing.space2,
              }}
            >
              <View style={{ flex: 1 }}>
                <AppText accessibilityRole="header">{slot.label}</AppText>
              </View>
              {FEATURE_F_005 && FEATURE_F_014 ? (
                <IconButton
                  icon="search"
                  variant="plain"
                  label={t('food.catalog.search.forMeal', { slot: slot.label })}
                  onPress={() => foodRoutes.search(shown, slot.id)}
                />
              ) : null}
              {FEATURE_F_015 && FEATURE_F_005 && FEATURE_F_014 ? (
                <IconButton
                  icon="barcode"
                  variant="plain"
                  label={t('food.scan.forMeal', { slot: slot.label })}
                  onPress={() => foodRoutes.scan(shown, slot.id)}
                />
              ) : null}
              <IconButton
                icon="plus"
                variant="plain"
                label={tSlot('food.entry.slot.add', { slot: slot.label })}
                onPress={() => foodRoutes.addLabel(shown, slot.id)}
              />
            </View>
          ))}
        </List>
      ) : null}
      {writeError ? <StatusBanner tone="error" message={writeError} /> : null}
      {undo ? (
        <ListRow
          title={t('food.deleted')}
          trailing={
            <TextButton
              label={t('action.undoDelete')}
              disabled={restoring}
              onPress={() => restoreOnce(() => restore(undo))}
            />
          }
        />
      ) : null}
      {load.kind === 'loading' ? <LoadingLine /> : null}
      {load.kind === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {load.kind === 'offline' ? <StatusBanner message={t('food.day.offlineNotLoaded')} /> : null}
      {day && day.entries.length === 0 ? <AppText color="muted">{t('food.day.empty')}</AppText> : null}
      <List>
        {day?.entries.map((entry, index) => {
          const slotLabel = slots.find((slot) => slot.id === entry.mealSlotId)?.label;
          const startMove = FEATURE_F_103 && slots.length > 0 ? () => setMoving(entry.id) : undefined;
          return (
            <Fragment key={entry.id}>
              <ListRow
                title={entryName(entry)}
                subtitle={entrySubtitle(entry, [entryTime(entry), slotLabel])}
                onPress={() => foodRoutes.entry(entry.id)}
                onLongPress={startMove}
                trailing={
                  <MenuButton
                    label={t('a11y.itemOptions', { item: names[index] ?? '' })}
                    closeLabel={t('action.close')}
                    items={[
                      ...(startMove
                        ? [{ label: tSlot('food.entry.slot.moveName', { name: entryName(entry) }), onPress: startMove }]
                        : []),
                      { label: t('action.delete'), tone: 'danger', onPress: () => confirmDelete(entry) },
                    ]}
                  />
                }
              />
              {moving === entry.id ? (
                <View style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
                  <MealMovePanel
                    accountId={accountId}
                    online={online}
                    entry={entry}
                    slots={slots}
                    onStale={reload}
                    onClose={(moved) => {
                      setMoving(null);
                      if (moved) reload();
                    }}
                  />
                </View>
              ) : null}
            </Fragment>
          );
        })}
      </List>
      {FEATURE_F_039 && day ? (
        <DayReview key={viewKey} accountId={accountId} date={shown} online={online} reloadKey={attempt} />
      ) : null}
      {day && day.entries.length > 0 ? (
        <MacroTotals date={shown} accountId={accountId} reloadKey={attempt} keep={background} totals={day.totals} />
      ) : null}
      <NutrientTotals date={shown} accountId={accountId} reloadKey={attempt} keep={background} />
      {FEATURE_F_094 && day ? (
        <DayReference date={shown} accountId={accountId} entries={day.entries} reloadKey={attempt} />
      ) : null}
      <TargetProgress date={shown} accountId={accountId} reloadKey={attempt + waterKey} keep={background} />
      {FEATURE_F_106 && day && slots.length > 0 ? (
        <MealTargetLines
          accountId={accountId}
          date={shown}
          slots={slots}
          entries={day.entries}
          reloadKey={attempt}
          keep={background}
        />
      ) : null}
      <MoreLinks date={shown} />
      {FEATURE_F_124 ? (
        <MealSlotsSection
          key={accountId}
          accountId={accountId}
          online={online}
          reloadKey={attempt}
          onSlots={setSlots}
        />
      ) : null}
      {/* Without a chosen date the key stays over midnight, so an amount being typed is not lost. */}
      <WaterSection
        key={['water', accountId, date ?? 'today'].join(':')}
        date={shown}
        accountId={accountId}
        onChanged={waterChanged}
        pull={pull}
      />
      <FastingSection accountId={accountId} pull={pull} />
    </Screen>
  );
}
