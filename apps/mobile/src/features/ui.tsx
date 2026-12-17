// The small building blocks the feature screens share (Task 709): a section, a choice group, a multiline field, a note card,
// a load hook with a retry and the signed-in guard. They sit here, not in @ritm/ui-native, so this change touches no shared
// file; a later task may move them into the kit. Every visible string is passed in already translated (QG-07).
import { AppText, Button, StatusBanner, useTheme } from '@ritm/ui-native';
import { Redirect, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { t } from '@ritm/i18n';
import type { AccountId } from '@ritm/shared/ids';
import type { Result } from '@ritm/shared/result';
import { useSession } from '../session/session.tsx';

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
  return (
    <View
      style={{
        gap: theme.spacing.space2,
        padding: theme.spacing.space4,
        borderRadius: theme.radius.lg,
        borderWidth: 1,
        borderColor: theme.colors.cardBorder,
        backgroundColor: theme.colors.surface200,
      }}
    >
      {children}
    </View>
  );
}

export function Row({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>{children}</View>;
}

/** One-of-many choice: a radio group (no option preselected unless `value` says so, BR-038). */
export function ChoiceGroup<V extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: V | null;
  options: ReadonlyArray<{ value: V; label: string }>;
  onChange: (value: V) => void;
}) {
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={legend} style={{ gap: theme.spacing.space1 }}>
      <AppText variant="caption" color="muted">
        {legend}
      </AppText>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={{
              padding: theme.spacing.space2,
              paddingHorizontal: theme.spacing.space4,
              borderRadius: theme.radius.md,
              borderWidth: 1,
              borderColor: selected ? theme.colors.brand : theme.colors.cardBorder,
              backgroundColor: theme.colors.surface200,
            }}
          >
            <AppText color={selected ? 'brand' : 'ink'}>{option.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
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
        padding: theme.spacing.space2,
        paddingHorizontal: theme.spacing.space4,
        borderRadius: theme.radius.md,
        borderWidth: 1,
        borderColor: checked ? theme.colors.brand : theme.colors.cardBorder,
        backgroundColor: theme.colors.surface200,
      }}
    >
      <AppText color={checked ? 'brand' : 'ink'}>{label}</AppText>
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
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText variant="caption" color="muted">
        {label}
      </AppText>
      <TextInput
        multiline
        textAlignVertical="top"
        accessibilityLabel={label}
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
          borderColor: errorText ? theme.colors.accent : theme.colors.cardBorder,
          backgroundColor: theme.colors.surface200,
        }}
      />
      {hint ? (
        <AppText variant="caption" color="muted">
          {hint}
        </AppText>
      ) : null}
      {errorText ? (
        <AppText variant="caption" color="accent">
          {errorText}
        </AppText>
      ) : null}
    </View>
  );
}

export type Load<T> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error' };

/** A server read held in the screen's own state, reloaded on demand; `read` must be stable (useCallback). */
export function useLoad<T, E>(read: () => Promise<Result<T, E>>): [Load<T>, () => void] {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void read().then((result) => {
      if (live) setState(result.ok ? { status: 'ready', value: result.value } : { status: 'error' });
    });
    return () => {
      live = false;
    };
  }, [read, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return [state, reload];
}

export function LoadingLine() {
  return <AppText color="muted">{t('state.loading')}</AppText>;
}

export function RetryLine({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ gap: 8 }}>
      <StatusBanner tone="error" message={t('error.generic')} />
      <Button label={t('action.retry')} variant="secondary" onPress={onRetry} />
    </View>
  );
}

/** Refetches when the screen comes back into focus (a revocation seen then removes the rows, BR-024); not on first focus. */
export function useReloadOnFocus(reload: () => void): void {
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) first.current = false;
      else reload();
    }, [reload]),
  );
}
