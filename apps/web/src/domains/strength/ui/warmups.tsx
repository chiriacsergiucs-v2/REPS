// F-049 warm-up marking (Task 240, PF-117): the toggle on a set row of the active workout and the marker shown in the
// draft and in the history. Mounted by src/app only in a build that enables F-049 (screens-strength.tsx), so this module is
// absent from a build without it (T-201). Warm-ups stay in the set list; only volume totals leave them out (Question 113).
import { t } from '@reps/i18n';
import { Checkbox, StatusTag } from '../../../ui-kit/index.ts';
import type { WarmupParts } from './shared.tsx';
import './strength.css';

export const warmupParts: WarmupParts = {
  Toggle({ set, onChange }) {
    return (
      <span className="strength__warmup">
        <Checkbox
          label={t('strength.warmup.toggle', { n: String(set.position) })}
          checked={set.isWarmup === true}
          onChange={onChange}
        />
      </span>
    );
  },
  Marker({ set }) {
    return set.isWarmup === true ? (
      <span className="strength__warmup">
        <StatusTag tone="neutral" text={t('strength.warmup.label')} />
      </span>
    ) : null;
  },
};
