// SCR-066 Saved meals (web: food/ui/SavedMealScreen.tsx; F-017): log a saved meal to a chosen day and see that day's total,
// and save the ticked entries of a day as one meal. One held operation id per intent (ADR-010): a second press while one is
// in flight does nothing, and offline sends nothing. Energy-only entries have no label basis and are not offered (BR-002).
import { savedMealMessage } from '@reps/app-core/food-forms';
import { t } from '@reps/i18n';
import {
  foodData,
  foodSavedMeals,
  savedMealLineFromEntry,
  savedMealTotals,
  type FoodDay,
  type SavedMeal,
} from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate, type IanaZone } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Card,
  Checkbox,
  HeroImage,
  Icon,
  Screen,
  Surface,
  TextField,
  useTheme,
} from '@reps/ui-native';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { useJournalContext } from '../journal-context.ts';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { DayTotalsLines } from './DayScreen.tsx';
import { type Note } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { energyText, entriesText, entryName, portionText } from './shared.ts';
import { LoadingLine } from '../ui.tsx';

type Common = { accountId: AccountId; online: boolean; zone: IanaZone; today: CivilDate; date: CivilDate };

export function SavedMealScreen({ date }: { date: CivilDate | null }) {
  const { accountId, online, zone, today } = useJournalContext();
  if (accountId === null) return null;
  return (
    <SavedMeals key={accountId} accountId={accountId} online={online} zone={zone} today={today} date={date ?? today} />
  );
}

function SavedMeals(props: Common) {
  const { accountId, online, zone, today } = props;
  const theme = useTheme();
  const read = useCallback(() => foodSavedMeals.listSavedMeals({ accountId }), [accountId]);
  const [meals, reload] = useLoad(read, { key: accountId, onUnauthenticated: strengthRoutes.signIn });
  const [logDate, setLogDate] = useState<string>(props.date);
  const [status, setStatus] = useState<Note | null>(null);
  const [dayAfterLog, setDayAfterLog] = useState<FoodDay | null>(null);
  const inFlight = useRef(new Set<string>());
  // Moves on each date change and log, so a day read that comes back late is dropped.
  const dayRead = useRef(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  const log = async (meal: SavedMeal): Promise<void> => {
    const parsed = parseCivilDate(logDate);
    if (!parsed.ok) return setStatus({ tone: 'error', text: t('food.report.rangeMissing') });
    if (!online) return setStatus({ tone: 'error', text: t('error.offlineWrite') });
    if (inFlight.current.has(meal.id)) return; // a double tap never sends a second command
    inFlight.current.add(meal.id);
    const read = ++dayRead.current;
    setBusyId(meal.id);
    setStatus(null);
    const input = { mealId: meal.id, journalDate: parsed.value, entryZone: zone };
    const done = await runWithPending(
      pendingKey(accountId, 'food_log_saved_meal', meal.id, parsed.value),
      input,
      (operationId) => foodSavedMeals.logSavedMeal(input, { operationId, accountId }),
    );
    inFlight.current.delete(meal.id);
    setBusyId(null);
    if (!done.ok) return setStatus({ tone: 'error', text: t(savedMealMessage(done.error)) });
    setStatus({ tone: 'ok', text: t('food.savedMeal.logged', { name: meal.name }) });
    const day = await foodData.getFoodDay({ date: parsed.value, accountId });
    if (read === dayRead.current) setDayAfterLog(day.ok ? day.value : null);
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
        <HeroImage art="mese-salvate" variant="thumb" />
        <View style={{ flex: 1, gap: theme.spacing.space1 }}>
          <AppText variant="title" accessibilityRole="header">
            {t('food.savedMeal.title')}
          </AppText>
          <AppText color="muted">{t('food.savedMeal.subtitle')}</AppText>
        </View>
      </View>
      <DateField
        label={t('food.savedMeal.logTo')}
        value={logDate}
        initial={today}
        onChange={(next) => {
          dayRead.current += 1;
          setLogDate(next);
          setDayAfterLog(null); // the total shown belongs to the day it was logged to
        }}
      />
      <NoteLine note={status} />
      {dayAfterLog ? <DayTotalsLines totals={dayAfterLog.totals} /> : null}
      {meals.status === 'loading' ? <LoadingLine /> : null}
      {meals.status === 'error' ? <RetryBlock error={meals.error} onRetry={reload} /> : null}
      {meals.status === 'ready' && meals.value.length === 0 ? (
        <AppText color="muted">{t('food.savedMeal.empty')}</AppText>
      ) : null}
      {meals.status === 'ready'
        ? meals.value.map((meal, index) => {
            const names = meal.lines.flatMap((line) => (line.foodName ? [line.foodName] : []));
            return (
              <Surface key={meal.id} style={{ gap: theme.spacing.space2, padding: theme.spacing.space6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.space2 }}>
                  <View style={{ flex: 1, gap: theme.spacing.space1 }}>
                    <AppText accessibilityRole="header" size={18}>
                      {meal.name}
                    </AppText>
                    <AppText color="muted">
                      {names.length === meal.lines.length ? names.join(', ') : entriesText(meal.lines.length)}
                    </AppText>
                    {savedMealTotals(meal.lines).map((total) => (
                      <AppText key={total.unit} color="focus" weight="700">
                        {energyText(total.totalUnrounded, total.unit)}
                      </AppText>
                    ))}
                  </View>
                  <Icon name="utensils" color={index % 2 ? theme.colors.fresh : theme.colors.brand} />
                </View>
                <Button
                  icon="plus"
                  label={t('food.savedMeal.logShort')}
                  accessibilityLabel={t('food.savedMeal.log', { name: meal.name })}
                  disabled={busyId === meal.id}
                  onPress={() => void log(meal)}
                />
              </Surface>
            );
          })
        : null}
      <SaveSection {...props} onSaved={reload} />
    </Screen>
  );
}

function SaveSection({ accountId, online, today, date: initialDate, onSaved }: Common & { onSaved: () => void }) {
  const [date, setDate] = useState<string>(initialDate);
  const [picked, setPicked] = useState<ReadonlySet<Uuid>>(new Set());
  const [name, setName] = useState('');
  const [message, setMessage] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  useConfirmLeave(name.trim() !== '' || picked.size > 0);
  const parsed = parseCivilDate(date);
  const day = parsed.ok ? parsed.value : initialDate;
  const read = useCallback(() => foodData.getFoodDay({ date: day, accountId }), [day, accountId]);
  const [load, reloadDay] = useLoad(read, { key: `${accountId}:${day}`, onUnauthenticated: strengthRoutes.signIn });
  // As on the web, a day that did not load offers no entries.
  const entries = load.status === 'ready' ? load.value.entries : [];
  const saveable = entries.filter((entry) => savedMealLineFromEntry(entry) !== null);

  const save = async (): Promise<void> => {
    if (inFlight.current) return;
    const lines = saveable.filter((e) => picked.has(e.id)).map((e) => savedMealLineFromEntry(e));
    const valid = lines.flatMap((line) => (line ? [line] : []));
    if (name.trim() === '') return setMessage({ tone: 'error', text: t('food.savedMeal.nameRequired') });
    if (valid.length === 0) return setMessage({ tone: 'error', text: t('food.savedMeal.linesRequired') });
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const input = { name: name.trim(), lines: valid };
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_saved_meal', 'new', date),
      input,
      (operationId) => foodSavedMeals.saveSavedMeal(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) return setMessage({ tone: 'error', text: t(savedMealMessage(done.error)) });
    setMessage({ tone: 'ok', text: t('food.savedMeal.saved') });
    setName('');
    setPicked(new Set());
    onSaved();
  };

  return (
    <Card title={t('food.savedMeal.saveAction')}>
      <AppText color="muted">{t('food.savedMeal.pickHint')}</AppText>
      <DateField
        label={t('food.savedMeal.pickEntries')}
        value={date}
        initial={today}
        onChange={(next) => {
          setDate(next);
          setPicked(new Set());
        }}
      />
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reloadDay} /> : null}
      {load.status === 'ready' && saveable.length === 0 ? <AppText color="muted">{t('food.day.empty')}</AppText> : null}
      {saveable.map((entry) => (
        <Checkbox
          key={entry.id}
          label={[entryName(entry), portionText(entry), energyText(entry.energyValue, entry.energyUnit)]
            .filter(Boolean)
            .join(' · ')}
          checked={picked.has(entry.id)}
          onChange={(on) =>
            setPicked((prev) => {
              const next = new Set(prev);
              if (on) next.add(entry.id);
              else next.delete(entry.id);
              return next;
            })
          }
        />
      ))}
      <TextField label={t('food.savedMeal.name')} value={name} onChangeText={setName} />
      <NoteLine note={message} />
      <Button label={t('action.save')} disabled={busy} onPress={() => void save()} />
    </Card>
  );
}
