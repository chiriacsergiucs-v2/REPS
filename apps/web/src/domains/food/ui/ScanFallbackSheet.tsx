// UI-145 Scan fallback sheet (Task 334, PF-097; F-015): opens when a scan finds no product, the person rejects the
// product found, or the code cannot be read. It offers the way out, never a dead end: write the label values (F-014, the
// manual entry always works; nothing typed so far is touched, the sheet holds no form data) or search another product by
// name. The scan screen (SCR-071, Task 254) supplies the name search; the button shows only when the caller does.
// With F-135 it also offers to report a missing or wrong product (Task 335; CatalogReport).
// All text through t() (QG-07).
import { useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { afterDialogClosed, BottomSheet, Button, DiscardConfirm } from '../../../ui-kit/index.ts';
import { CatalogReport, type CatalogReportProps } from './CatalogReport.tsx';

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
  /** Opens the search by name (SCR-116). */
  onSearchName?: () => void;
  onCancel: () => void;
  /** Who reports a catalog problem (F-135); without it the report action is not offered. */
  accountId?: AccountId;
  issues?: CatalogReportProps['issues'];
}

export function ScanFallbackSheet(props: ScanFallbackSheetProps): ReactElement | null {
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const cancel = () => (dirty ? setAsking(true) : props.onCancel());
  return (
    <BottomSheet
      open={props.open}
      title={t('food.scan.fallback.title')}
      onClose={props.onCancel}
      dirty={dirty}
      onDiscardRequest={() => setAsking(true)}
      footer={
        <Button variant="text" onPress={cancel}>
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
      {__FEATURE_F_135__ && props.accountId ? (
        <CatalogReport accountId={props.accountId} issues={props.issues} onDirtyChange={setDirty} />
      ) : null}
      <DiscardConfirm
        open={asking}
        onKeep={() => setAsking(false)}
        onDiscard={() => {
          setAsking(false);
          afterDialogClosed(props.onCancel);
        }}
      />
    </BottomSheet>
  );
}
