import { useRef, useState, type ComponentRef } from 'react';
import { Platform, type HostInstance, type Pressable } from 'react-native';
import { BottomSheet } from './BottomSheet.tsx';
import { Button } from './Button.tsx';
import { IconButton } from './IconButton.tsx';
import { noteOpener } from './modal-focus.ts';

export type MenuItem = { label: string; onPress: () => void; tone?: 'danger' };

export type MenuButtonProps = {
  /** Already translated name that says which item the menu belongs to; also the sheet's title. */
  label: string;
  items: ReadonlyArray<MenuItem>;
  closeLabel: string;
  disabled?: boolean;
};

/** CMP-026 MenuButton: one button that opens the actions of an item in a BottomSheet. */
export function MenuButton({ label, items, closeLabel, disabled = false }: MenuButtonProps) {
  // The sheet is mounted only while open or, on iOS, until it reports that it is gone.
  const [sheet, setSheet] = useState<'none' | 'open' | 'closing'>('none');
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  // iOS presents no modal or alert over a modal that is still up: the action waits for the menu to be gone.
  const chosen = useRef<(() => void) | null>(null);
  const close = () => setSheet(Platform.OS === 'ios' ? 'closing' : 'none');
  /** A dialog the action opens returns focus to the menu's button: the pressed item is gone by then. */
  const act = (action: () => void) => {
    noteOpener(trigger.current as HostInstance | null);
    action();
  };
  const dismissed = () => {
    setSheet((now) => (now === 'closing' ? 'none' : now));
    const action = chosen.current;
    chosen.current = null;
    if (action) act(action);
  };
  return (
    <>
      <IconButton
        ref={trigger}
        icon="more-vertical"
        label={label}
        variant="plain"
        disabled={disabled}
        onPress={() => setSheet('open')}
      />
      {sheet === 'none' ? null : (
        <BottomSheet
          open={sheet === 'open'}
          title={label}
          onClose={close}
          onDismiss={dismissed}
          footer={<Button label={closeLabel} variant="secondary" onPress={close} />}
        >
          {items.map((item) => (
            <Button
              key={item.label}
              label={item.label}
              variant={item.tone ?? 'secondary'}
              onPress={() => {
                close();
                if (Platform.OS === 'ios') chosen.current = item.onPress;
                else act(item.onPress);
              }}
            />
          ))}
        </BottomSheet>
      )}
    </>
  );
}
