import { Platform } from 'react-native';

/** The smallest side of a touch target: 48dp on Android (Material), 44pt elsewhere (Apple HIG). */
export const MIN_TARGET = Platform.OS === 'android' ? 48 : 44;
