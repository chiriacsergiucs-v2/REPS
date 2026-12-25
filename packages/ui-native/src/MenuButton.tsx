import { useRef, useState } from 'react';
import { Platform, Pressable } from 'react-native';
import { BottomSheet } from './BottomSheet.tsx';
import { Button } from './Button.tsx';
import { Icon } from './Icon.tsx';
import { MIN_TARGET } from './target.ts';
import { useTheme } from './theme.tsx';

export type MenuItem = { label: string; onPress: () => void; tone?: 'danger' };

export type MenuButtonProps = {
  /** Already translated name that says which item the menu belongs to; also the sheet's title. */
  label: string;
  items: ReadonlyArray<MenuItem>;
  closeLabel: string;
};

/** CMP-026 MenuButton: one button that opens the actions of an item in a BottomSheet. */
export function MenuButton({ label, items, closeLabel }: MenuButtonProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  // iOS presents no modal or alert over a modal that is still up: the action waits for the menu to be gone.
  const chosen = useRef<(() => void) | null>(null);
  const runChosen = () => {
    const action = chosen.current;
    chosen.current = null;
    action?.();
  };
  return (
    <>
      {/* Icon-only, same "more-vertical" icon as the web MenuButton (CMP-026). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          minWidth: MIN_TARGET,
          minHeight: MIN_TARGET,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: theme.radius.pill,
          borderWidth: 1,
          borderColor: theme.colors.controlBorder,
          backgroundColor: theme.colors.surface200,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Icon name="more-vertical" />
      </Pressable>
      <BottomSheet
        open={open}
        title={label}
        onClose={() => setOpen(false)}
        onDismiss={runChosen}
        footer={<Button label={closeLabel} variant="secondary" onPress={() => setOpen(false)} />}
      >
        {items.map((item) => (
          <Button
            key={item.label}
            label={item.label}
            variant={item.tone ?? 'secondary'}
            onPress={() => {
              setOpen(false);
              if (Platform.OS === 'ios') chosen.current = item.onPress;
              else item.onPress();
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
}
