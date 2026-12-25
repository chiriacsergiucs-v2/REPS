// The small building blocks the feature screens share (Task 709): a section, a row, a multiline field, the loading line
// and the signed-in guard; the choice group, checkbox, card and spinner are in @reps/ui-native, the retry block is
// `RetryBlock.tsx` and the load hook is `useLoad.ts` (Task 786). The blocks here stay out of the kit until a later task moves them. Every visible string is
// passed in already translated (QG-07).
import { AppText, ErrorCaption, Loading, useTheme } from '@reps/ui-native';
import { Redirect } from 'expo-router';
import { type ComponentRef, type ReactNode, type Ref } from 'react';
import { TextInput, View, type Text } from 'react-native';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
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

export function Row({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>{children}</View>;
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
  labelRef,
}: {
  label: string;
  hint?: string;
  value: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
  errorText?: string | undefined;
  minLines?: number;
  /** The label, for a screen that moves screen-reader focus to the field's form. */
  labelRef?: Ref<ComponentRef<typeof Text>> | undefined;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText {...(labelRef ? { ref: labelRef } : {})} variant="caption" color="muted">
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
          borderColor: errorText ? theme.colors.error : theme.colors.controlBorder,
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

/** The one loading state of a section or a screen: the kit's spinner and "Se încarcă…". */
export function LoadingLine({ quiet = false }: { quiet?: boolean }) {
  return <Loading label={t('state.loading')} announce={!quiet} />;
}
