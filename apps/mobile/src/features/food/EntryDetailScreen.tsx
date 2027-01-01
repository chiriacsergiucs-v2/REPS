// The native entry detail (SCR-014 Food entry; F-006, F-017, F-032, F-033): one saved entry with every stored input, its
// energy and its nutrients ("necunoscut" when not entered, never 0, BR-008) and the edit, copy, repeat, replace and delete
// actions. Delete keeps the screen in a deleted state with Undo until the person leaves (D-342). The save of a delete or
// undo holds one operation id until a definitive answer (platform/journal). Offline: writes are refused before any request
// (D-345). Native counterpart of apps/web/src/domains/food/ui/FoodEntryScreen.tsx (behaviour only; nothing imported).
import { RetryBlock } from '../RetryBlock.tsx';
import { useSingleFlight } from '../use-single-flight.ts';
import { t, type MessageKey } from '@reps/i18n';
import { foodData, type FoodEntry } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { formatCivilDate } from '@reps/i18n';
import {
  AppText,
  BackControl,
  Button,
  HeroImage,
  Screen,
  StatusBanner,
  Surface,
  TextButton,
  useTheme,
} from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { useJournalContext } from '../journal-context.ts';
import { foodRoutes } from '../routes.ts';
import { FEATURE_F_008, FEATURE_F_030, FEATURE_F_103, FEATURE_F_104 } from '../feature-constants.ts';
import { MealSlotPicker } from './MealSlotPicker.tsx';
import { EntryServings } from './EntryServings.tsx';
import { EntryFavourite } from './FavouriteStar.tsx';
import { RatingControl } from './RatingControl.tsx';
import {
  BASIS_KEY,
  commandMessage,
  decimalText,
  energyText,
  entryName,
  instantText,
  portionText,
  PREP_KEY,
  ROUTE_KEY,
  shortDate,
  UNIT_KEY,
} from './shared.ts';
import { LoadingLine } from '../ui.tsx';

/** The entry is gone or the id is not one: the typed "not found" screen with a way back. */
export function MissingEntry() {
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <StatusBanner tone="error" message={t('food.detail.missing')} />
    </Screen>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={[label, value].join(': ')}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: theme.spacing.space2,
        paddingVertical: theme.spacing.space2,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.cardBorder,
      }}
    >
      <AppText color="muted">{label}</AppText>
      <AppText weight="600" shrink>
        {value}
      </AppText>
    </View>
  );
}

/** CMP-107 NutrientList: null is "necunoscut" (BR-008). Values are grams per label basis as entered. */
const macrosOfEntry = (entry: FoodEntry): ReadonlyArray<readonly [MessageKey, string]> => {
  const text = (value: Decimal | null) =>
    value === null ? t('nutrient.unknown') : `${decimalText(value)} ${t('food.measure.g')}`;
  return [
    ['nutrient.protein', text(entry.proteinPerBasis)],
    ['nutrient.fat', text(entry.fatPerBasis)],
    ['nutrient.carbs', text(entry.carbohydratePerBasis)],
  ];
};

type Load =
  | { kind: 'loading' }
  | { kind: 'ready'; entry: FoodEntry }
  | { kind: 'missing' }
  | { kind: 'error'; error: { readonly kind: string } };

export function FoodEntryDetailScreen({ entryId }: { entryId: Uuid }) {
  const theme = useTheme();
  const { accountId, online, today, zone } = useJournalContext();
  // The result is stored with the entry and account it belongs to; another key reads as loading.
  const [stored, setStored] = useState<{ key: string; load: Load }>({ key: '', load: { kind: 'loading' } });
  const [copiedFrom, setCopiedFrom] = useState<{ key: string; entry: FoodEntry } | null>(null);
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, once] = useSingleFlight();
  const [mealLabel, setMealLabel] = useState<string | null>(null);
  const viewKey = `${accountId ?? ''}:${entryId}`;
  const load: Load = stored.key === viewKey ? stored.load : { kind: 'loading' };

  useEffect(() => {
    if (accountId === null) return;
    let live = true;
    const key = `${accountId}:${entryId}`;
    void foodData.getFoodEntry({ entryId, accountId }).then(async (found) => {
      if (!live) return;
      if (!found.ok) {
        setStored({
          key,
          load: found.error.kind === 'not_found' ? { kind: 'missing' } : { kind: 'error', error: found.error },
        });
        return;
      }
      setStored({ key, load: { kind: 'ready', entry: found.value } });
      // "Copiat din" only while the source is there (a deleted source hides the row).
      const sourceId = found.value.copiedFrom;
      if (sourceId) {
        const source = await foodData.getFoodEntry({ entryId: sourceId, accountId });
        if (live && source.ok && source.value.deletedAt === null) setCopiedFrom({ key, entry: source.value });
      }
    });
    return () => {
      live = false;
    };
  }, [accountId, entryId, attempt]);

  if (accountId === null) return null;
  const entry = load.kind === 'ready' ? load.entry : null;

  const write = async (entryNow: FoodEntry, deleted: boolean) => {
    setMessage(null);
    if (!online) return setMessage('error.offlineWrite');
    const input = { entryId: entryNow.id, baseRevision: entryNow.revision };
    const result = await runWithPending(
      pendingKey(accountId, 'food_set_entry_deleted', entryNow.id, deleted ? 'delete' : 'undo'),
      input,
      (operationId) =>
        deleted
          ? foodData.deleteFoodEntry(input, { operationId, accountId })
          : foodData.undoDeleteFoodEntry(input, { operationId, accountId }),
    );
    // Without a health consent the delete answers no record (ADR-044): the shown entry keeps its own values.
    if (result.ok) setStored({ key: viewKey, load: { kind: 'ready', entry: { ...entryNow, ...result.value } } });
    else {
      setMessage(commandMessage(result.error));
      // Changed elsewhere: read it again, so the next try carries the current revision.
      if (result.error.kind === 'stale_revision') setAttempt((n) => n + 1);
    }
  };

  const confirmDelete = (entryNow: FoodEntry) => {
    setMessage(null);
    if (!online) return setMessage('error.offlineWrite');
    const named = `${entryName(entryNow)} · ${energyText(entryNow.energyValue, entryNow.energyUnit)}`;
    Alert.alert(t('food.delete.title'), named, [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('action.delete'), style: 'destructive', onPress: () => once(() => write(entryNow, true)) },
    ]);
  };

  if (load.kind === 'loading') {
    return (
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={foodRoutes.back} />
        <LoadingLine />
      </Screen>
    );
  }
  if (!entry) {
    return (
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={foodRoutes.back} />
        {load.kind !== 'error' ? (
          <StatusBanner tone="error" message={t('food.detail.missing')} />
        ) : load.error.kind === 'offline' ? (
          <>
            <StatusBanner message={t('food.day.offlineNotLoaded')} />
            <Button variant="secondary" label={t('action.retry')} onPress={() => setAttempt((n) => n + 1)} />
          </>
        ) : (
          <RetryBlock error={load.error} onRetry={() => setAttempt((n) => n + 1)} />
        )}
        <Button variant="secondary" label={t('food.day.title')} onPress={() => foodRoutes.day(today)} />
      </Screen>
    );
  }

  const deleted = entry.deletedAt !== null;
  const labelValue =
    entry.basis === 'whole_portion'
      ? `${decimalText(entry.labelEnergyValue)} ${t(UNIT_KEY[entry.energyUnit])}`
      : `${decimalText(entry.labelEnergyValue)} ${t(UNIT_KEY[entry.energyUnit])} ${t(BASIS_KEY[entry.basis])}`;
  const portion = portionText(entry);
  // Two actions a row.
  const half = { flexGrow: 1, flexBasis: '45%' } as const;
  const source = copiedFrom?.key === viewKey ? copiedFrom.entry : null;
  const subtitle = [portion, deleted || !entry.mealSlotId ? null : mealLabel].filter(Boolean).join(' · ');
  const dayText = t('food.detail.goToDay', { date: shortDate(entry.journalDate, today) });
  const card = { gap: theme.spacing.space2, padding: theme.spacing.space6 };
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => foodRoutes.day(entry.journalDate)} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
        <HeroImage art="detalii-intrare" variant="thumb" />
        <View style={{ flexShrink: 1, gap: theme.spacing.space1 }}>
          <AppText variant="caption" color="muted">
            {tFoodMarks('food.detail.overline')}
          </AppText>
          <AppText variant="title">{t('food.day.title')}</AppText>
        </View>
      </View>
      <Surface style={card}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.space4 }}>
          <View style={{ flex: 1, gap: theme.spacing.space1 }}>
            <AppText accessibilityRole="header" variant="body" size={20} weight="700">
              {entryName(entry)}
            </AppText>
            {subtitle ? (
              <AppText variant="caption" color="muted">
                {subtitle}
              </AppText>
            ) : null}
          </View>
          <AppText variant="title" color="focus" shrink>
            {entry.route === 'energy_only'
              ? `${energyText(entry.energyValue, entry.energyUnit)} · ${t('food.entry.energyOnly')}`
              : energyText(entry.energyValue, entry.energyUnit)}
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
          {macrosOfEntry(entry).map(([key, value]) => (
            <View
              key={key}
              style={{
                flexGrow: 1,
                flexBasis: 88,
                alignItems: 'center',
                padding: theme.spacing.space2,
                borderRadius: theme.radius.md,
                backgroundColor: `${theme.colors.muted}14`,
              }}
            >
              <AppText variant="caption" color="muted">
                {t(key)}
              </AppText>
              <AppText weight="700">{value}</AppText>
            </View>
          ))}
        </View>
      </Surface>
      {deleted ? (
        <View style={{ gap: theme.spacing.space2 }}>
          <StatusBanner message={t('food.detail.deleted')} />
          <TextButton label={t('action.undoDelete')} disabled={busy} onPress={() => once(() => write(entry, false))} />
          <Button variant="secondary" label={dayText} onPress={() => foodRoutes.day(entry.journalDate)} />
        </View>
      ) : null}
      <Surface style={{ padding: theme.spacing.space6 }}>
        <AppText accessibilityRole="header" variant="body" size={18} weight="700">
          {tFoodMarks('food.detail.nutrition')}
        </AppText>
        {macrosOfEntry(entry).map(([key, value]) => (
          <Detail key={key} label={t(key)} value={value} />
        ))}
        <Detail label={t('food.detail.labelValue')} value={labelValue} />
        {entry.preparationState ? (
          <Detail label={t('food.detail.state')} value={t(PREP_KEY[entry.preparationState])} />
        ) : null}
        {portion ? <Detail label={t('food.detail.portion')} value={portion} /> : null}
        <Detail label={t('food.form.date')} value={formatCivilDate(entry.journalDate, 'short')} />
        <Detail label={t('food.detail.savedAt')} value={instantText(entry.recordedAt, entry.entryZone)} />
        <Detail label={t('food.detail.route')} value={t(ROUTE_KEY[entry.route])} />
        {source ? (
          <>
            <Detail label={t('food.detail.copiedFrom')} value={shortDate(source.journalDate, today)} />
            <TextButton
              label={shortDate(source.journalDate, today)}
              accessibilityLabel={t('a11y.itemAction', {
                action: t('food.detail.copiedFrom'),
                item: shortDate(source.journalDate, today),
              })}
              onPress={() => foodRoutes.entry(source.id)}
            />
          </>
        ) : null}
      </Surface>
      {message ? <StatusBanner tone="error" message={t(message)} /> : null}
      {deleted ? null : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
            <View style={half}>
              <Button icon="pencil" label={t('action.edit')} onPress={() => foodRoutes.edit(entry.id)} />
            </View>
            <View style={half}>
              <Button
                variant="secondary"
                icon="copy"
                label={t('food.entry.copy')}
                onPress={() => foodRoutes.copy(entry.id)}
              />
            </View>
            <View style={half}>
              <Button
                variant="secondary"
                icon="calendar"
                label={t('food.repeat.action')}
                onPress={() => foodRoutes.repeat(entry.id)}
              />
            </View>
            <View style={half}>
              <Button
                variant="dangerSoft"
                icon="trash"
                label={t('action.delete')}
                onPress={() => confirmDelete(entry)}
              />
            </View>
          </View>
          <View style={{ alignItems: 'center' }}>
            {entry.route === 'energy_only' ? (
              <View>
                <TextButton
                  label={t('food.detail.replace')}
                  onPress={() => foodRoutes.replace(entry.id, entry.journalDate)}
                />
              </View>
            ) : null}
            <View>
              <TextButton icon="calendar" label={dayText} onPress={() => foodRoutes.day(entry.journalDate)} />
            </View>
          </View>
        </>
      )}
      {FEATURE_F_030 && entry.personalFoodId && !deleted ? (
        <EntryServings
          key={entry.id}
          foodId={entry.personalFoodId}
          accountId={accountId}
          online={online}
          today={today}
          zone={zone}
        />
      ) : null}
      {FEATURE_F_008 && entry.catalogProductId && !deleted ? (
        <EntryFavourite
          key={entry.id}
          accountId={accountId}
          online={online}
          productId={entry.catalogProductId}
          name={entryName(entry)}
        />
      ) : null}
      {FEATURE_F_103 && !deleted ? (
        <MealSlotPicker
          key={entry.id}
          accountId={accountId}
          online={online}
          entry={entry}
          onEntry={(next) => setStored({ key: viewKey, load: { kind: 'ready', entry: next } })}
          onMealLabel={setMealLabel}
        />
      ) : null}
      {FEATURE_F_104 && entry.catalogProductId && !deleted ? (
        <RatingControl key={entry.id} accountId={accountId} online={online} productId={entry.catalogProductId} />
      ) : null}
    </Screen>
  );
}
