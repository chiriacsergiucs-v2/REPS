// UI-145 Scan fallback sheet (F-015; web: food/ui/ScanFallbackSheet.tsx): opens when a scan finds no product, the person
// rejects the product found, or the code cannot be read. It offers the way out, never a dead end: search by name or write
// the label values. Nothing typed elsewhere is touched. With F-135 it also offers to report the product (CatalogReport);
// while that report is unsent, every way out asks first.
import { t, type MessageKey } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { AppText, BottomSheet, Button } from '@reps/ui-native';
import { useState } from 'react';
import { Alert } from 'react-native';
import { FEATURE_F_135 } from '../feature-constants.ts';
import { CatalogReport } from './CatalogReport.tsx';

export type ScanFallbackReason = 'not_found' | 'wrong_choice' | 'unreadable';

const BODY: Record<ScanFallbackReason, MessageKey> = {
  not_found: 'food.scan.fallback.notFound',
  wrong_choice: 'food.scan.fallback.wrongChoice',
  unreadable: 'food.scan.fallback.unreadable',
};

export function ScanFallbackSheet({
  open,
  reason,
  onEnterLabel,
  onSearchName,
  onCancel,
  accountId,
}: {
  open: boolean;
  reason: ScanFallbackReason;
  onEnterLabel: () => void;
  onSearchName: () => void;
  onCancel: () => void;
  /** Who reports a catalog problem (F-135). */
  accountId: AccountId;
}) {
  const [dirty, setDirty] = useState(false);
  const leave = (next: () => void) => {
    if (!dirty) return next();
    Alert.alert(t('food.form.discard.title'), undefined, [
      { text: t('food.form.keepEditing'), style: 'cancel' },
      {
        text: t('food.form.discard'),
        style: 'destructive',
        onPress: () => {
          setDirty(false);
          next();
        },
      },
    ]);
  };
  const cancel = () => leave(onCancel);
  return (
    <BottomSheet
      open={open}
      title={t('food.scan.fallback.title')}
      onClose={cancel}
      closeOnBackdrop={!dirty}
      footer={<Button variant="secondary" label={t('food.scan.fallback.cancel')} onPress={cancel} />}
    >
      <AppText>{t(BODY[reason])}</AppText>
      <Button variant="secondary" label={t('food.scan.fallback.searchName')} onPress={() => leave(onSearchName)} />
      <Button label={t('food.scan.fallback.enterLabel')} onPress={() => leave(onEnterLabel)} />
      {FEATURE_F_135 ? <CatalogReport accountId={accountId} onDirtyChange={setDirty} /> : null}
    </BottomSheet>
  );
}
