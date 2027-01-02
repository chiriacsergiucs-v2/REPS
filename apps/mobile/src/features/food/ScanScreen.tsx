// SCR-071 Scan product (F-015; web: food/ui/BarcodeScanScreen.tsx): the camera reads a code, the own foods (F-028) and
// then the local catalog copy are asked for it, and a product found opens the label form. An unknown or unreadable code
// opens the fallback sheet; a refused or unusable camera shows its message. Search by name and the manual label are always
// offered. No frame or code leaves the device except the code sent to the database lookup, and none is logged (QG-05).
import {
  catalogReads,
  foodPersonalFoods,
  resolveScannedCode,
  type CatalogProduct,
  type PersonalFood,
} from '@reps/domain-food';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Card,
  Chip,
  ListRow,
  Loading,
  Screen,
  TextButton,
  useAnnounce,
  useTheme,
} from '@reps/ui-native';
import { CameraView, useCameraPermissions, type BarcodeType } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { FEATURE_F_028 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes } from '../routes.ts';
import { FoodEntryScreen } from './EntryScreen.tsx';
import { LogAmount } from './LogServing.tsx';
import { ScanFallbackSheet, type ScanFallbackReason } from './ScanFallbackSheet.tsx';
import { BASIS_KEY, energyText } from './shared.ts';

/** The formats of the code model; iOS reports a UPC-A code as an EAN-13 with a leading zero. */
const FORMATS: BarcodeType[] = ['ean13', 'ean8', 'upc_a'];

type State =
  | { kind: 'scanning' }
  | { kind: 'looking' }
  | { kind: 'found'; product: CatalogProduct }
  | { kind: 'own'; food: PersonalFood }
  | { kind: 'fallback'; reason: ScanFallbackReason }
  | { kind: 'error'; message: string };

export function ScanScreen({ date, mealSlotId }: { date: CivilDate | null; mealSlotId: Uuid | null }) {
  const { accountId, online, today, zone } = useJournalContext();
  const theme = useTheme();
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ kind: 'scanning' });
  // The camera reports the same code many times: only the first report of a scan is looked up.
  const read = useRef(false);
  // A lookup answers only the scan that started it: leaving the screen or starting over drops a late answer.
  const round = useRef(0);
  useEffect(() => {
    if (!focused) return;
    return () => {
      round.current += 1;
      read.current = false;
      // An open fallback sheet stays, so that an unsent report is not lost when something else navigates.
      setState((now) => (now.kind === 'looking' ? { kind: 'scanning' } : now));
    };
  }, [focused]);
  // Android still allows asking after one refusal, so the answer itself marks the camera as refused.
  const [answered, setAnswered] = useState(false);

  // As on the web, opening the screen asks for the camera.
  const undecided = permission !== null && !permission.granted && permission.canAskAgain;
  const asked = useRef(false);
  useEffect(() => {
    if (!undecided || asked.current) return;
    asked.current = true;
    void requestPermission().finally(() => setAnswered(true));
  }, [undecided, requestPermission]);

  useAnnounce(state.kind === 'looking' ? t('food.scan.looking') : null, { everywhere: true });

  if (state.kind === 'found') {
    return <FoodEntryScreen mode="label" date={date} mealSlotId={mealSlotId} product={state.product} scanned />;
  }
  if (accountId === null) return null;

  const again = () => {
    read.current = false;
    setState({ kind: 'scanning' });
    if (permission && !permission.granted) void requestPermission();
  };

  const lookUp = async (value: string) => {
    if (read.current) return;
    read.current = true;
    const mine = (round.current += 1);
    setState({ kind: 'looking' });
    // Codes compare in the 14-digit form, as the catalog lookup does.
    const ownLookup = FEATURE_F_028
      ? async (code: string) => {
          const list = await foodPersonalFoods.listPersonalFoods({ accountId });
          if (!list.ok) return list;
          const wanted = code.padStart(14, '0');
          return ok(list.value.find((f) => f.code?.padStart(14, '0') === wanted) ?? null);
        }
      : undefined;
    const result = await resolveScannedCode<PersonalFood>(value, (code) => catalogReads.lookupGtin(code), ownLookup);
    if (mine !== round.current) return;
    if (result.kind === 'own') return setState({ kind: 'own', food: result.food });
    if (result.kind === 'found') return setState({ kind: 'found', product: result.product });
    if (result.kind === 'failed') return setState({ kind: 'error', message: readFailureText(result.error) });
    setState({ kind: 'fallback', reason: result.kind });
  };

  const day = date ?? today;
  const search = () => foodRoutes.search(day, mealSlotId ?? undefined);
  const label = () => foodRoutes.enterLabel(day, mealSlotId ?? undefined);
  // The sheet closes before the screen changes; the scan starts over when the person comes back.
  const leave = (go: () => void) => {
    round.current += 1;
    read.current = false;
    setState({ kind: 'scanning' });
    go();
  };
  const refused = permission !== null && !permission.granted && (answered || !permission.canAskAgain);

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title">{t('food.scan.title')}</AppText>
      {state.kind === 'scanning' && permission?.granted ? (
        <>
          <AppText color="muted">{t('food.scan.hint')}</AppText>
          {/* The camera runs only while this screen is the one in front. */}
          {focused ? (
            <Card title={t('food.scan.video')} action={<Chip text={t('food.scan.active')} />}>
              <View
                accessible
                accessibilityLabel={t('food.scan.video')}
                style={{ aspectRatio: 3 / 4, borderRadius: theme.radius.lg, overflow: 'hidden' }}
              >
                <CameraView
                  style={{ flex: 1 }}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: FORMATS }}
                  onBarcodeScanned={({ data }) => void lookUp(data)}
                  onMountError={() => setState({ kind: 'error', message: t('camera.unavailable') })}
                />
              </View>
            </Card>
          ) : null}
        </>
      ) : null}
      {state.kind === 'scanning' && refused ? <RetryBlock text={t('food.scan.cameraDenied')} onRetry={again} /> : null}
      {state.kind === 'looking' ? <Loading label={t('food.scan.looking')} announce={false} /> : null}
      {FEATURE_F_028 && state.kind === 'own' ? (
        <>
          <Card title={t('food.scan.own')}>
            <ListRow
              icon="utensils"
              iconTone="fresh"
              title={state.food.name}
              subtitle={t('food.personal.rowMeta', {
                energy: energyText(state.food.energyValue, state.food.energyUnit),
                basis: t(BASIS_KEY[state.food.basis]),
              })}
            />
          </Card>
          <LogAmount
            food={state.food}
            accountId={accountId}
            online={online}
            today={day}
            meal={mealSlotId}
            zone={zone}
          />
          <Button variant="secondary" icon="barcode" label={t('food.scan.again')} onPress={again} />
        </>
      ) : null}
      {state.kind === 'error' ? <RetryBlock text={state.message} onRetry={again} /> : null}
      <View style={{ alignSelf: 'center' }}>
        <TextButton label={t('food.scan.fallback.searchName')} onPress={search} />
      </View>
      <View style={{ alignSelf: 'center' }}>
        <TextButton label={t('food.scan.fallback.enterLabel')} onPress={label} />
      </View>
      <ScanFallbackSheet
        open={state.kind === 'fallback'}
        reason={state.kind === 'fallback' ? state.reason : 'not_found'}
        onSearchName={() => leave(search)}
        onEnterLabel={() => leave(label)}
        onCancel={again}
        accountId={accountId}
      />
    </Screen>
  );
}
