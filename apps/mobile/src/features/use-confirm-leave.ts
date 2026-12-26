// The question before a screen with unsaved input is left (Android back, the iOS swipe, the Back button). One call per
// screen: a second dirty guard on the same route would ask twice, so a screen with several forms passes their union.
import { useNavigation, usePreventRemove } from 'expo-router';
import { confirmDiscard } from './confirm-discard.ts';

/** `left` is set by the screen itself before it leaves on its own (a finished or discarded workout). */
export function useConfirmLeave(dirty: boolean, left?: { readonly current: boolean }): void {
  const navigation = useNavigation();
  usePreventRemove(dirty, ({ data }) => {
    const go = () => navigation.dispatch(data.action);
    if (left?.current) go();
    else confirmDiscard(go);
  });
}
