// What every import screen gets from the shell, and the parts the five steps share: the step indicator, the common actions
// (Continuă, Înapoi, Anulează importul with its confirmation) and the text helpers (native counterpart of the web's
// transfer/ui/shared.tsx). Every visible string goes through t() (QG-07). "Anulează importul" and "Înapoi" are not rendered
// while the import is sending or unconfirmed, because the import may already be committed (RV3-006).
import { transferData, type TransferData } from '@reps/domain-transfer';
import { LOCALE, t, type MessageKey } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { isIanaZone, type IanaZone, type Instant } from '@reps/shared/time';
import { AppText, Button, useTheme } from '@reps/ui-native';
import { useRouter, type Href } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { FEATURE_EXITS, IMPORT_STEPS } from '../routes.ts';
import { Row, useAccountGuard } from '../ui.tsx';
import { resetWizard, type WizardState } from '@reps/domain-transfer';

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

function deviceZone(): IanaZone {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (isIanaZone(zone) ? zone : 'UTC') as IanaZone;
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
            now: () => new Date().toISOString() as Instant,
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

const plurals = new Intl.PluralRules(LOCALE);
/** A register text with ` | `-separated one, few and other forms (RV3-012). */
export function pluralText(text: string, count: number): string {
  const [one = '', few = '', other = ''] = text.split(' | ');
  const category = plurals.select(count);
  return category === 'one' ? one : category === 'few' ? few : other;
}

const STEP_NAMES: ReadonlyArray<MessageKey> = [
  'import.stepName.1',
  'import.stepName.2',
  'import.stepName.3',
  'import.stepName.4',
  'import.stepName.5',
];

/** "Pasul n din 5" and the name of the current step. */
export function StepIndicator({ step }: { step: 1 | 2 | 3 | 4 | 5 }) {
  const stepText = t('import.step', { n: String(step) });
  const stepName = t(STEP_NAMES[step - 1] ?? 'import.stepName.1');
  return (
    <View accessible accessibilityLabel={[stepText, stepName].join(': ')}>
      <AppText color="muted">{stepText}</AppText>
      <AppText variant="caption" color="muted">
        {stepName}
      </AppText>
    </View>
  );
}

export function WizardPage({
  step,
  heading,
  children,
}: {
  step: 1 | 2 | 3 | 4 | 5;
  heading?: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: theme.spacing.space4, gap: theme.spacing.space4 }}
      keyboardShouldPersistTaps="handled"
    >
      <AppText accessibilityRole="header" variant="title">
        {t('import.title')}
      </AppText>
      <StepIndicator step={step} />
      {heading ? (
        <AppText accessibilityRole="header" variant="body" color="muted">
          {heading}
        </AppText>
      ) : null}
      {children}
    </ScrollView>
  );
}

/** "Continuă", "Înapoi" and "Anulează importul". */
export function WizardActions({
  ctx,
  state,
  back,
  onContinue,
  blockedReason,
  extra,
}: {
  ctx: TransferContext;
  state: WizardState;
  back: Href | null;
  onContinue?: () => void;
  blockedReason?: string | undefined;
  extra?: ReactNode;
}) {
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
    <View style={{ gap: 8 }}>
      {blockedReason ? (
        <AppText variant="caption" color="muted">
          {blockedReason}
        </AppText>
      ) : null}
      {extra}
      {onContinue ? (
        <Button label={t('action.continue')} onPress={onContinue} disabled={blockedReason !== undefined} />
      ) : null}
      {busy ? null : (
        <Row>
          {back ? <Button label={t('action.back')} variant="secondary" onPress={() => ctx.nav.go(back)} /> : null}
          <Button label={t('import.cancel')} variant="secondary" onPress={confirmCancel} />
        </Row>
      )}
    </View>
  );
}

export const columnLabel = (index: number): string => t('import.columnN', { n: String(index + 1) });
/** A column as the mapping shows it: with the header's name when row 1 is a header (G-074), else its number. */
export const columnName = (index: number, header: ReadonlyArray<string> | null): string => {
  const name = header?.[index]?.trim();
  return name ? t('import.columnNamed', { n: String(index + 1), name }) : columnLabel(index);
};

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
      <AppText variant="caption" color="muted">
        {caption}
      </AppText>
      <ScrollView horizontal accessibilityLabel={caption}>
        <View>
          <View style={{ flexDirection: 'row' }}>
            {Array.from({ length: width }, (_, i) => (
              <View key={i} style={cell}>
                <AppText variant="caption" color="muted">
                  {columnName(i, header)}
                </AppText>
              </View>
            ))}
          </View>
          {rows.map((row, r) => (
            <View key={r} style={{ flexDirection: 'row' }}>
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
