// UI-145 Scan fallback sheet (Task 334, PF-097; F-015): opens when a scan finds no product, the person rejects the
// product found, or the code cannot be read. It offers the way out, never a dead end: write the label values (F-014, the
// manual entry always works; nothing typed so far is touched, the sheet holds no form data) or search another product by
// name. The name search needs the catalog (F-005, Question 781), so its button shows only when the caller supplies
// `onSearchName`; nothing supplies it yet. All text through t() (QG-07).
import type { ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { BottomSheet, Button } from '../../../ui-kit/index.ts';

export type ScanFallbackReason = 'not_found' | 'wrong_choice' | 'unreadable';

const BODY: Record<ScanFallbackReason, MessageKey> = {
  not_found: 'food.scan.fallback.notFound',
  wrong_choice: 'food.scan.fallback.wrongChoice',
  unreadable: 'food.scan.fallback.unreadable',
};

export interface ScanFallbackSheetProps {
  open: boolean;
  reason: ScanFallbackReason;
  /** Opens the manual label screen (SCR-012). */
  onEnterLabel: () => void;
  /** Opens the search by name; omit while the catalog does not exist. */
  onSearchName?: () => void;
  onCancel: () => void;
}

export function ScanFallbackSheet(props: ScanFallbackSheetProps): ReactElement | null {
  return (
    <BottomSheet
      open={props.open}
      title={t('food.scan.fallback.title')}
      onClose={props.onCancel}
      footer={
        <Button variant="text" onPress={props.onCancel}>
          {t('food.scan.fallback.cancel')}
        </Button>
      }
    >
      <p>{t(BODY[props.reason])}</p>
      {props.onSearchName ? (
        <Button variant="secondary" onPress={props.onSearchName}>
          {t('food.scan.fallback.searchName')}
        </Button>
      ) : null}
      <Button variant="primary" onPress={props.onEnterLabel}>
        {t('food.scan.fallback.enterLabel')}
      </Button>
    </BottomSheet>
  );
}
