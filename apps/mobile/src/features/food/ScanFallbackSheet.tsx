// UI-145 Scan fallback sheet (F-015; web: food/ui/ScanFallbackSheet.tsx): opens when a scan finds no product, the person
// rejects the product found, or the code cannot be read. It offers the way out, never a dead end: search by name or write
// the label values. It holds no form data, so nothing typed elsewhere is touched.
import { t, type MessageKey } from '@reps/i18n';
import { AppText, BottomSheet, Button } from '@reps/ui-native';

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
}: {
  open: boolean;
  reason: ScanFallbackReason;
  onEnterLabel: () => void;
  onSearchName: () => void;
  onCancel: () => void;
}) {
  return (
    <BottomSheet
      open={open}
      title={t('food.scan.fallback.title')}
      onClose={onCancel}
      footer={<Button variant="secondary" label={t('food.scan.fallback.cancel')} onPress={onCancel} />}
    >
      <AppText>{t(BODY[reason])}</AppText>
      <Button variant="secondary" label={t('food.scan.fallback.searchName')} onPress={onSearchName} />
      <Button label={t('food.scan.fallback.enterLabel')} onPress={onEnterLabel} />
    </BottomSheet>
  );
}
