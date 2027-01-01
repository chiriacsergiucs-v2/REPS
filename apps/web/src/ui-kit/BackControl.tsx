// The one in-app "Înapoi" control (the Reps design-system artifact; UI-D22): an arrow in the top bar (ADR-062), or a text
// button at the top of a screen drawn without the shell. The caller passes where it goes.
import { useContext, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { BackSlotContext } from './BackSlot.ts';
import { Icon } from './Icon.tsx';

export function BackControl({ label, onPress }: { label: string; onPress(): void }): ReactElement {
  const slot = useContext(BackSlotContext);
  const button = (
    <button type="button" className="btn btn--text back" onClick={onPress}>
      <Icon name="chevron-left" />
      <span className="btn__label">{label}</span>
    </button>
  );
  return slot ? createPortal(button, slot) : button;
}
