// Back from a settings screen: where the person came from, else the Account tab.
import { router } from 'expo-router';

export const settingsBack = () => (router.canGoBack() ? router.back() : router.replace('/account'));
