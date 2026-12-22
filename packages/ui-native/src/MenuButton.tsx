import { useState } from 'react';
import { BottomSheet } from './BottomSheet.tsx';
import { Button } from './Button.tsx';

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
  return (
    <>
      <Button label="⋯" accessibilityLabel={label} variant="secondary" onPress={() => setOpen(true)} />
      <BottomSheet
        open={open}
        title={label}
        onClose={() => setOpen(false)}
        footer={<Button label={closeLabel} variant="secondary" onPress={() => setOpen(false)} />}
      >
        {items.map((item) => (
          <Button
            key={item.label}
            label={item.label}
            variant={item.tone ?? 'secondary'}
            onPress={() => {
              setOpen(false);
              item.onPress();
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
}
