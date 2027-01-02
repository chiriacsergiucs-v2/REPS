import type { ComponentRef, Ref } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AppText } from './AppText.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { notePress } from './modal-focus.ts';
import { useDesign, useTheme } from './theme.tsx';
import { MIN_TARGET } from './target.ts';

type ButtonElement = ComponentRef<typeof Pressable>;

export type ButtonProps = {
  /** Already translated label. */
  label: string;
  onPress: () => void;
  /** Already translated name for screen readers, when the visible label does not say which item it acts on. */
  accessibilityLabel?: string;
  /**
   * `danger` is an outline with an accent edge and ink text (accent is not for body text, Task 818), for an
   * action that takes something away; `dangerSoft` is the drawn pale red pill; `destructive` is the solid red button of
   * a confirmation.
   */
  variant?: 'primary' | 'secondary' | 'danger' | 'dangerSoft' | 'destructive';
  /** An icon before the label. */
  icon?: IconName;
  disabled?: boolean;
  /** The current choice among sibling buttons: announced as selected and marked with a check, not colour alone. */
  selected?: boolean;
  /** The pressable itself, for a screen that moves screen-reader focus to it. */
  ref?: Ref<ButtonElement>;
};

/** The primary fill, drawn behind the label: navy, blue, teal; deep rose to purple under Femeie. */
function PrimaryFill() {
  const { colors } = useTheme();
  const end = useDesign() === 'femeie' ? colors.accent : colors.fresh;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="primary" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.focus} />
            <Stop offset="0.55" stopColor={colors.brand} />
            <Stop offset="1" stopColor={end} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#primary)" />
      </Svg>
    </View>
  );
}

/** A pill button: primary is the gradient fill with its ink text, secondary is an outline. */
export function Button({
  label,
  onPress,
  accessibilityLabel = label,
  variant = 'primary',
  icon,
  disabled = false,
  selected,
  ref,
}: ButtonProps) {
  const theme = useTheme();
  const primary = variant === 'primary';
  const labelColor = {
    primary: 'brandInk',
    secondary: 'focus',
    danger: 'ink',
    dangerSoft: 'error',
    destructive: 'surface100',
  } as const;
  const edge = {
    primary: 'transparent',
    secondary: `${theme.colors.brand}59`,
    danger: theme.colors.accent,
    dangerSoft: 'transparent',
    destructive: theme.colors.error,
  };
  const outline = variant === 'secondary' || variant === 'danger';
  const ink = disabled ? 'muted' : labelColor[variant];
  const fill = (pressed: boolean): string => {
    // A disabled outline stays an outline, so a filled button still reads as the main one.
    if (disabled) return outline ? 'transparent' : `${theme.colors.muted}1f`;
    if (primary) return theme.colors.brand;
    if (variant === 'destructive') return theme.colors.error;
    if (variant === 'dangerSoft') return `${theme.colors.error}1f`;
    return pressed ? theme.colors.surface200 : 'transparent';
  };
  return (
    <Pressable
      {...(ref ? { ref } : {})}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, ...(selected === undefined ? {} : { selected }) }}
      disabled={disabled}
      onPress={(event) => {
        notePress(event);
        onPress();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.space2,
        justifyContent: 'center',
        minHeight: primary ? MIN_TARGET + theme.spacing.space1 : MIN_TARGET,
        paddingVertical: theme.spacing.space2,
        paddingHorizontal: theme.spacing.space6,
        borderRadius: theme.radius.pill,
        overflow: 'hidden',
        // A danger action keeps a colour cue with a thicker accent border, its label in ink (Task 818).
        // Disabled stays readable, as on the web: a flat muted fill and a dashed edge, not faded text.
        borderWidth: disabled ? 1 : primary ? 0 : variant === 'danger' ? 2 : 1,
        borderStyle: disabled ? 'dashed' : 'solid',
        borderColor: disabled ? theme.colors.controlBorder : edge[variant],
        backgroundColor: fill(pressed),
        ...(primary && !disabled
          ? { boxShadow: [{ offsetX: 0, offsetY: 8, blurRadius: 18, color: `${theme.colors.brand}4d` }] }
          : {}),
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {primary && !disabled ? <PrimaryFill /> : null}
      {selected || icon ? <Icon name={selected ? 'check' : (icon ?? 'check')} color={theme.colors[ink]} /> : null}
      <AppText color={ink} weight={primary ? '700' : '600'} align="center" shrink>
        {label}
      </AppText>
    </Pressable>
  );
}
