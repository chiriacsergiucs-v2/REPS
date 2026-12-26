import { useRef, useState } from 'react';
import { Platform } from 'react-native';
import { BottomSheet } from './BottomSheet.tsx';
import { Button } from './Button.tsx';
import { IconButton } from './IconButton.tsx';

export type MenuItem = { label: string; onPress: () => void; tone?: 'danger' };

export type MenuButtonProps = {
  /** Already translated name that says which item the menu belongs to; also the sheet's title. */
  label: string;
  items: ReadonlyArray<MenuItem>;
  closeLabel: string;
};

/** CMP-026 MenuButton: one button that opens the actions of an item in a BottomSheet. */
export function MenuButton({ label, items, closeLabel }: MenuButtonProps) {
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
      <IconButton icon="more-vertical" label={label} variant="plain" onPress={() => setOpen(true)} />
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
