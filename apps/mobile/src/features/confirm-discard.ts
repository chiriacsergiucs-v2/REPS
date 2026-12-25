// The question before typed values are dropped (the Back button, Android back, the iOS swipe and a form's Discard).
import { t } from '@reps/i18n';
import { Alert } from 'react-native';

export function confirmDiscard(discard: () => void, question: string = t('form.discardText')): void {
  Alert.alert(question, undefined, [
    { text: t('note.keepEditing'), style: 'cancel' },
    { text: t('food.form.discard'), style: 'destructive', onPress: discard },
  ]);
}
