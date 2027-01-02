// What every import screen gets from the shell, and the parts the five steps share: the step indicator, the common actions
// (Înapoi at the top, Continuă and Anulează importul with its confirmation) and the text helpers (native counterpart of the web's
// transfer/ui/shared.tsx). Every visible string goes through t() (QG-07). "Anulează importul" and "Înapoi" are not rendered
// while the import is sending or unconfirmed, because the import may already be committed (RV3-006).
import { resetWizard, transferData, wizardState, type TransferData, type WizardState } from '@reps/domain-transfer';
import { columnName } from '@reps/app-core/transfer';
import { t, type MessageKey } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { deviceZone, type IanaZone, type Instant } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Card,
  HeroImage,
  Icon,
  Screen,
  StatusBarStrip,
  useScreenPadding,
  useTheme,
  type IconName,
} from '@reps/ui-native';
import { useFocusEffect, useNavigation, usePreventRemove, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, type ReactElement, type ReactNode } from 'react';
import { Alert, FlatList, ScrollView, View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { nowInstant } from '../journal-context.ts';
import { FEATURE_EXITS, IMPORT_STEPS } from '../routes.ts';
import { useAccountGuard } from '../ui.tsx';
import { DraftFailedNotice } from './draft-failed.tsx';

export { columnName };

/** In-app paths of the wizard (src/features/routes.ts). */
export interface TransferNav {
  file: Href;
  columns: Href;
  exercises: Href;
  preview: Href;
  result: Href;
  home: Href;
  workouts: Href;
  go(path: Href, options?: { replace?: boolean }): void;
}

export interface TransferContext {
  data: TransferData;
  accountId: AccountId;
  online: boolean;
  zone: IanaZone;
  /** The clock; the export names the file by today's civil date. */
  now: () => Instant;
  nav: TransferNav;
}

/** The transfer context of the signed-in account, or the redirect to sign-in (Task 707). */
export function useTransferContext(): { ctx: TransferContext } | { redirect: ReactNode } {
  const guard = useAccountGuard();
  const router = useRouter();
  const online = useOnline();
  const accountId = 'accountId' in guard ? guard.accountId : null;
  const ctx = useMemo<TransferContext | null>(
    () =>
      accountId === null
        ? null
        : {
            data: transferData,
            accountId,
            online,
            zone: deviceZone(),
            now: nowInstant,
            nav: {
              ...IMPORT_STEPS,
              home: FEATURE_EXITS.home,
              workouts: FEATURE_EXITS.workouts,
              go: (path, options) => (options?.replace ? router.replace(path) : router.push(path)),
            },
          },
    [accountId, online, router],
  );
  return ctx ? { ctx } : { redirect: 'redirect' in guard ? guard.redirect : null };
}

export { pluralText } from '@reps/i18n';

const STEP_NAMES: ReadonlyArray<MessageKey> = [
  'import.stepName.1',
  'import.stepName.2',
  'import.stepName.3',
  'import.stepName.4',
  'import.stepName.5',
];

/** "Pasul n din 5" and the name of the current step. */
function StepIndicator({ step }: { step: 1 | 2 | 3 | 4 | 5 }) {
  const stepText = t('import.step', { n: String(step) });
  const stepName = t(STEP_NAMES[step - 1] ?? 'import.stepName.1');
  return (
    <View accessible accessibilityLabel={[stepText, stepName].join(': ')} style={{ alignItems: 'center' }}>
      <AppText color="muted">{stepText}</AppText>
      <AppText variant="caption" color="muted">
        {stepName}
      </AppText>
    </View>
  );
}

export function WizardPage<T>({
  step,
  heading,
  back,
  list,
  children,
}: {
  step: 1 | 2 | 3 | 4 | 5;
  heading?: string;
  /** "Înapoi" at the top; absent while the import is sending or unconfirmed (RV3-006). */
  back?: (() => void) | undefined;
  /** A long list, drawn virtualized: `children` come above its rows and `footer` below them. */
  list?: {
    data: ReadonlyArray<T>;
    keyExtractor: (item: T) => string;
    renderItem: (item: T) => ReactElement;
    footer: ReactNode;
  };
  children: ReactNode;
}) {
  const theme = useTheme();
  const padding = useScreenPadding();
  const top = (
    <>
      {back ? <BackControl label={t('action.back')} onPress={back} /> : null}
      <Card>
        <View style={{ alignItems: 'center', gap: theme.spacing.space2 }}>
          {step === 1 ? <HeroImage art="import-csv" variant="thumb" /> : null}
          <AppText accessibilityRole="header" variant="title" align="center">
            {t('import.title')}
          </AppText>
          <StepIndicator step={step} />
          {heading ? (
            <AppText accessibilityRole="header" variant="body" color="muted" align="center">
              {heading}
            </AppText>
          ) : null}
        </View>
      </Card>
      <DraftFailedNotice />
      {children}
    </>
  );
  if (!list) return <Screen scroll>{top}</Screen>;
  const gap = theme.spacing.space4;
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface100 }}>
      <FlatList
        style={{ flex: 1 }}
        contentContainerStyle={{ ...padding, gap }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        data={list.data}
        keyExtractor={list.keyExtractor}
        renderItem={({ item }) => list.renderItem(item)}
        ListHeaderComponent={<View style={{ gap }}>{top}</View>}
        ListFooterComponent={<View style={{ gap }}>{list.footer}</View>}
      />
      <StatusBarStrip />
    </View>
  );
}

/**
 * While the import is sending or unconfirmed, Android back and the iOS swipe do not leave the step, like the hidden
 * "Înapoi" (RV3-006). The live store is read: the step leaves for the result in the same tick the phase ends.
 */
export function useHoldWhileSending(phase: WizardState['phase']): void {
  const navigation = useNavigation();
  usePreventRemove(phase !== 'editing', ({ data }) => {
    if (wizardState().phase === 'editing') navigation.dispatch(data.action);
  });
}

/**
 * A step whose data is gone goes back to step 1, only while it is the screen in front: the earlier steps stay mounted
 * under the later ones, and a cancel on a later step must not be undone by their redirect.
 */
export function useStepRedirect(ready: boolean, nav: TransferNav): void {
  useFocusEffect(
    useCallback(() => {
      if (!ready) nav.go(nav.file, { replace: true });
    }, [ready, nav]),
  );
}

/** "Continuă" and "Anulează importul" ("Înapoi" is at the top of the page). */
export function WizardActions({
  ctx,
  state,
  onContinue,
  blockedReason,
  extra,
}: {
  ctx: TransferContext;
  state: WizardState;
  onContinue?: () => void;
  blockedReason?: string | undefined;
  extra?: ReactNode;
}) {
  const theme = useTheme();
  const busy = state.phase !== 'editing';
  const confirmCancel = () =>
    Alert.alert(t('import.cancel.title'), undefined, [
      { text: t('import.cancel.keep'), style: 'cancel' },
      {
        text: t('import.cancel'),
        style: 'destructive',
        onPress: () => {
          void ctx.data.discardImportDraft(ctx.accountId); // G-075: cancelling drops the same-device draft too
          resetWizard(ctx.accountId);
          ctx.nav.go(ctx.nav.home, { replace: true });
        },
      },
    ]);
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      {blockedReason ? (
        <AppText variant="caption" color="muted" align="center">
          {blockedReason}
        </AppText>
      ) : null}
      {extra}
      {onContinue ? (
        <Button label={t('action.continue')} onPress={onContinue} disabled={blockedReason !== undefined} />
      ) : null}
      {busy ? null : <Button label={t('import.cancel')} variant="danger" onPress={confirmCancel} />}
    </View>
  );
}

/** The drawn tinted circle with its glyph. */
export function IconBadge({ name, tone = 'brand' }: { name: IconName; tone?: 'brand' | 'fresh' | 'accent' }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: `${theme.colors[tone]}24`,
      }}
    >
      <Icon name={name} color={theme.colors[tone]} size={24} />
    </View>
  );
}

/** One record as a screen reader should say it: "column: value" for each cell. */
export const rowSpoken = (cells: ReadonlyArray<string>, header: ReadonlyArray<string> | null): string =>
  cells.map((cell, i) => t('a11y.itemAction', { action: columnName(i, header), item: cell })).join(', ');

/** CMP-202 RawRowsTable: the cells as they are in the file, as text only (never markup or formulas, T-117), in a side-scrolling grid. */
export function RawRowsTable({
  rows,
  caption,
  header = null,
}: {
  rows: ReadonlyArray<ReadonlyArray<string>>;
  caption: string;
  header?: ReadonlyArray<string> | null;
}) {
  const theme = useTheme();
  const width = rows.reduce((max, row) => Math.max(max, row.length, header?.length ?? 0), 0);
  const cell = { width: 120, padding: theme.spacing.space1 } as const;
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText size={18}>{caption}</AppText>
      <ScrollView
        horizontal
        accessibilityLabel={caption}
        style={{ borderWidth: 1, borderColor: theme.colors.cardBorder, borderRadius: theme.radius.md }}
      >
        <View>
          {/* Each data row says its column names, so the header row is not read by itself. */}
          <View
            style={{ flexDirection: 'row', backgroundColor: `${theme.colors.muted}1a` }}
            accessibilityElementsHidden={rows.length > 0}
            importantForAccessibility={rows.length > 0 ? 'no-hide-descendants' : 'auto'}
          >
            {Array.from({ length: width }, (_, i) => (
              <View key={i} style={cell}>
                <AppText variant="caption" color="muted">
                  {columnName(i, header)}
                </AppText>
              </View>
            ))}
          </View>
          {rows.map((row, r) => (
            <View
              key={r}
              style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: theme.colors.cardBorder }}
              accessible
              accessibilityLabel={rowSpoken(row, header)}
            >
              {Array.from({ length: width }, (_, i) => (
                <View key={i} style={cell}>
                  <AppText variant="caption">{row[i] ?? ''}</AppText>
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
