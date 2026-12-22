// The small building blocks the feature screens share (Task 709): a section, a multiline field, a note card, the loading
// and retry lines and the signed-in guard; the choice group, checkbox, card and loading state are in @reps/ui-native, and
// the load hook is `useLoad.ts` (Task 786). The blocks here stay out of the kit until a later task moves them. Every visible string is
// passed in already translated (QG-07).
import {
  AppText,
  Button,
  CHECK_MARK,
  ErrorCaption,
  StatusBanner,
  Surface,
  useAnnounce,
  useTheme,
} from '@reps/ui-native';
import { Redirect } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { useSession } from '../session/session.tsx';
import { readFailureText } from './read-failure.ts';

/** The signed-in account of the session (Task 707), or a redirect to the sign-in route when there is none. */
export function useAccountGuard(): { accountId: AccountId } | { redirect: ReactNode } {
  const { account } = useSession();
  return account ? { accountId: account.id } : { redirect: <Redirect href="/sign-in" /> };
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      {title ? (
        <AppText accessibilityRole="header" variant="body" color="muted">
          {title}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>{children}</Surface>;
}

export function Row({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>{children}</View>;
}

/** A yes/no choice with a label (a checkbox). */
export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.space1,
        minHeight: 44,
        padding: theme.spacing.space2,
        paddingHorizontal: theme.spacing.space4,
        borderRadius: theme.radius.md,
        borderWidth: 1,
        borderColor: checked ? theme.colors.focus : theme.colors.cardBorder,
        backgroundColor: theme.colors.surface200,
      }}
    >
      {checked ? <AppText color="focus">{CHECK_MARK}</AppText> : null}
      <AppText color={checked ? 'focus' : 'ink'}>{label}</AppText>
    </Pressable>
  );
}

/** A multiline text field (the kit's TextField is single line). */
export function NoteField({
  label,
  hint,
  value,
  onChangeText,
  editable = true,
  errorText,
  minLines = 4,
}: {
  label: string;
  hint?: string;
  value: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
  errorText?: string | undefined;
  minLines?: number;
}) {
  const theme = useTheme();
  useAnnounce(errorText, true);
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText variant="caption" color="muted">
        {label}
      </AppText>
      <TextInput
        multiline
        textAlignVertical="top"
        accessibilityLabel={label}
        accessibilityHint={errorText}
        value={value}
        editable={editable}
        onChangeText={onChangeText}
        autoCapitalize="sentences"
        style={{
          minHeight: theme.text.body.lineHeight * minLines,
          color: theme.colors.ink,
          fontSize: theme.text.body.fontSize,
          lineHeight: theme.text.body.lineHeight,
          padding: theme.spacing.space4,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          borderColor: errorText ? theme.colors.accent : theme.colors.controlBorder,
          backgroundColor: theme.colors.surface200,
        }}
      />
      {hint ? (
        <AppText variant="caption" color="muted">
          {hint}
        </AppText>
      ) : null}
      {errorText ? <ErrorCaption text={errorText} /> : null}
    </View>
  );
}

export function LoadingLine() {
  return <AppText color="muted">{t('state.loading')}</AppText>;
}

/** `error` is the failed read's value: a cut read shows its own message (Task 783), any other the generic error. */
export function RetryLine({ onRetry, error }: { onRetry: () => void; error?: { readonly kind: string } }) {
  return (
    <View style={{ gap: 8 }}>
      <StatusBanner tone="error" message={readFailureText(error)} />
      <Button label={t('action.retry')} variant="secondary" onPress={onRetry} />
    </View>
  );
}
