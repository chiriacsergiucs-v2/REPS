// SCR-074 Compare foods on the phone (Task 261, F-101; web: food/ui/CompareScreen.tsx; Question 117): two foods side by
// side, per 100 g; an unknown value reads "necunoscut", never 0 (BR-008). A personal food is offered only when its
// values are per 100 g (nothing is converted); its energy in kJ reads unknown.
import { COMPARED_FIELDS, type ComparedField, foodPersonalFoods } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tFoodExtras } from '@reps/i18n/food-extras';
import { COMPARED_LABEL, ownFood, type ChosenFood as Chosen } from '@reps/app-core/food-compare';
import type { AccountId } from '@reps/shared/ids';
import { AppText, BackControl, Button, Card, Screen, useTheme } from '@reps/ui-native';
import { usePreventRemove } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, BackHandler, type Text, View, useWindowDimensions } from 'react-native';
import { FEATURE_F_099 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes } from '../routes.ts';
import { LoadingLine, Row } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { CatalogSearch } from './CatalogSearch.tsx';
import { decimalText } from './shared.ts';

function OwnFoods({ accountId, onPick }: { accountId: AccountId; onPick: (food: Chosen) => void }) {
  const read = useCallback(() => foodPersonalFoods.listPersonalFoods({ accountId }), [accountId]);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingLine />;
  if (load.status === 'error') return <RetryBlock error={load.error} onRetry={reload} />;
  const foods = load.value.filter((food) => food.basis === 'per_100_g');
  if (foods.length === 0) return <AppText color="muted">{tFoodMarks('food.compare.ownNone')}</AppText>;
  return (
    <>
      {foods.map((food) => (
        <Button key={food.id} variant="secondary" label={food.name} onPress={() => onPick(ownFood(food))} />
      ))}
    </>
  );
}

export function CompareScreen() {
  const theme = useTheme();
  const { accountId } = useJournalContext();
  const [chosen, setChosen] = useState<readonly [Chosen | null, Chosen | null]>([null, null]);
  const [picking, setPicking] = useState<0 | 1 | null>(null);
  // Android's Back while picking returns to the comparison, as the on-screen Back does; the choices stay.
  useEffect(() => {
    if (picking === null) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setPicking(null);
      return true;
    });
    return () => subscription.remove();
  }, [picking]);
  // The iOS swipe back does the same: it closes the picker, never the comparison and its choices.
  usePreventRemove(picking !== null, () => setPicking(null));
  // Screen-reader focus follows the picker: its heading on opening, the button that opened it on closing.
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const firstOpener = useRef<ComponentRef<typeof View>>(null);
  const secondOpener = useRef<ComponentRef<typeof View>>(null);
  const opened = useRef<0 | 1 | null>(null);
  useEffect(() => {
    const opener = opened.current === 0 ? firstOpener : opened.current === 1 ? secondOpener : null;
    const target = picking === null ? opener : heading;
    opened.current = picking;
    if (target?.current) AccessibilityInfo.sendAccessibilityEvent(target.current, 'focus');
  }, [picking]);
  // With large text three columns break words apart: each field then stacks, with the food named beside its value.
  const stacked = useWindowDimensions().fontScale >= 1.5;
  if (accountId === null) return null;

  const pick = (food: Chosen) => {
    setChosen(([first, second]) => (picking === 0 ? [food, second] : [first, food]));
    setPicking(null);
  };
  const value = (food: Chosen | null, field: ComparedField): string => {
    if (!food) return tFoodMarks('food.compare.notChosen');
    const raw = food[field];
    if (raw === null) return t('nutrient.unknown');
    return tFoodMarks(field === 'energyKcalPer100g' ? 'food.compare.kcal' : 'food.compare.grams', {
      amount: decimalText(raw),
    });
  };
  const cell = stacked ? {} : ({ flex: 1 } as const);
  const row = { flexDirection: stacked ? 'column' : 'row', gap: theme.spacing.space2 } as const;

  // Only a catalog food has a category (possibly null); its source asks to be credited beside the values.
  const fromCatalog = chosen.some((food) => food?.category !== undefined);

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={picking === null ? foodRoutes.back : () => setPicking(null)} />
      <AppText variant="title" accessibilityRole="header">
        {tFoodMarks('food.compare.title')}
      </AppText>
      {picking === null ? (
        <>
          <AppText color="muted">{tFoodMarks('food.compare.hint')}</AppText>
          {chosen[0] && chosen[1] ? (
            <Card>
              <AppText accessibilityRole="header">{tFoodMarks('food.compare.per100g')}</AppText>
              {stacked
                ? chosen.map((food, index) =>
                    food?.category ? (
                      <AppText key={index} variant="caption" color="muted">
                        {[food.name, tFoodExtras(`food.category.${food.category}`)].join(': ')}
                      </AppText>
                    ) : null,
                  )
                : null}
              {stacked ? null : (
                <View style={row}>
                  <View style={cell} />
                  {chosen.map((food, index) => (
                    <View key={index} style={cell}>
                      <AppText variant="caption" color="muted">
                        {food?.name ?? tFoodMarks('food.compare.notChosen')}
                      </AppText>
                      {food?.category ? (
                        <AppText variant="caption" color="muted">
                          {tFoodExtras(`food.category.${food.category}`)}
                        </AppText>
                      ) : null}
                    </View>
                  ))}
                </View>
              )}
              {COMPARED_FIELDS.map((field) => (
                // One row reads as one sentence: the label, then each food with its value.
                <View
                  key={field}
                  style={row}
                  accessible
                  accessibilityLabel={[
                    tFoodMarks(COMPARED_LABEL[field]),
                    ...chosen.map((food) => [food?.name, value(food, field)].filter(Boolean).join(' ')),
                  ].join(', ')}
                >
                  <View style={cell}>
                    <AppText>{tFoodMarks(COMPARED_LABEL[field])}</AppText>
                  </View>
                  {chosen.map((food, index) => (
                    <View key={index} style={cell}>
                      <AppText>{stacked && food ? `${food.name}: ${value(food, field)}` : value(food, field)}</AppText>
                    </View>
                  ))}
                </View>
              ))}
              {fromCatalog ? (
                <AppText variant="caption" color="muted">
                  {t('food.catalog.attribution')}
                </AppText>
              ) : null}
            </Card>
          ) : (
            // Until both are picked there is no table; the one already picked is still named.
            chosen.map((food, index) => (food ? <AppText key={index}>{food.name}</AppText> : null))
          )}
          <Row>
            <Button
              ref={firstOpener}
              variant="secondary"
              label={tFoodMarks(chosen[0] ? 'food.compare.changeFirst' : 'food.compare.chooseFirst')}
              onPress={() => setPicking(0)}
            />
            <Button
              ref={secondOpener}
              variant="secondary"
              label={tFoodMarks(chosen[1] ? 'food.compare.changeSecond' : 'food.compare.chooseSecond')}
              onPress={() => setPicking(1)}
            />
          </Row>
        </>
      ) : (
        <>
          <AppText ref={heading} accessibilityRole="header">
            {tFoodMarks(picking === 0 ? 'food.compare.chooseFirst' : 'food.compare.chooseSecond')}
          </AppText>
          <CatalogSearch onPick={pick} />
          {FEATURE_F_099 ? (
            <>
              <AppText accessibilityRole="header">{tFoodMarks('food.compare.own')}</AppText>
              <OwnFoods accountId={accountId} onPick={pick} />
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
