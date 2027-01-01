// SCR-010's banner slot (RV4-018): consent's CMP-169 after an acceptance in this tab (WP-058, UIAC-SCR010-03). Its link
// opens SCR-033 for that trainer, or SCR-030 when F-021 is off and SCR-033 is not mounted (UI-D02).
import type { ReactElement } from 'react';
import { ConnectionBanner } from '../domains/consent/widgets.ts';
import { href } from './router.tsx';

export function JournalBanner(): ReactElement {
  return (
    <ConnectionBanner
      sharingHref={(id) =>
        __FEATURE_F_021__ ? href(`/conexiuni/antrenor/${encodeURIComponent(id)}`) : href('/conexiuni')
      }
    />
  );
}
