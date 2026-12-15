// The "Înapoi" control of the food screens (design-system.md §8, UI-D22): the same markup as the shell's BackButton
// (src/app/BackButton.tsx), which a domain cannot import (EN-3); it takes the press handler because the form screens
// guard leaving.
import type { ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { Icon } from '../../../ui-kit/index.ts';

export function FoodBack({ onPress }: { onPress(): void }): ReactElement {
  return (
    <button type="button" className="btn btn--text back" onClick={onPress}>
      <Icon name="chevron-left" />
      <span className="btn__label">{t('action.back')}</span>
    </button>
  );
}
