// A long list shows at most `step` rows, then "Arată mai multe" (docs/design-system/watercolor-rules.md, Surfaces).
import { useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Button } from './Button.tsx';

export function useShowMore<T>(items: readonly T[], step = 10): { shown: readonly T[]; more: ReactElement | null } {
  const [count, setCount] = useState(step);
  return {
    shown: items.slice(0, count),
    more:
      items.length > count ? (
        <Button variant="text" onPress={() => setCount(count + step)}>
          {t('action.showMore')}
        </Button>
      ) : null,
  };
}
