// The one look of the in-app "Înapoi" control on the food screens (UI-D22): a text button with a chevron. The screen
// passes where it goes and, where its parent is named, that name.
import type { ReactElement } from 'react';
import { Icon } from '../../../ui-kit/index.ts';

export function BackControl({ label, onPress }: { label: string; onPress(): void }): ReactElement {
  return (
    <button type="button" className="btn btn--text back" onClick={onPress}>
      <Icon name="chevron-left" />
      <span className="btn__label">{label}</span>
    </button>
  );
}
