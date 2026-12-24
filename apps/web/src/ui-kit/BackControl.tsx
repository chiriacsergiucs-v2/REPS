// The one in-app "Înapoi" control (the Reps design-system artifact; UI-D22): a text button with a chevron at the top of a
// screen. The caller passes where it goes and, where the parent is named, that name.
import type { ReactElement } from 'react';
import { Icon } from './Icon.tsx';

export function BackControl({ label, onPress }: { label: string; onPress(): void }): ReactElement {
  return (
    <button type="button" className="btn btn--text back" onClick={onPress}>
      <Icon name="chevron-left" />
      <span className="btn__label">{label}</span>
    </button>
  );
}
