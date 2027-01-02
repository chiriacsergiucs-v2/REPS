// Jest set-up (Task 721): AsyncStorage has no native module under Jest; every suite gets its in-memory mock (the layout
// and the appearance provider import it). A suite may still mock it itself.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Question 763: the native date picker has no native module under Jest. The iOS sheet's picker is a host view with the
// test id `date-time-picker` whose `onChange` a test fires; Android's dialog opener is a mock a test can drive.
jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual('react-native');
  const React = jest.requireActual('react');
  return {
    __esModule: true,
    default: (props: Record<string, unknown>) => React.createElement(View, { ...props, testID: 'date-time-picker' }),
    DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn() },
  };
});

// Question 762: the rest timer's screen wake and rest-end haptic have no native module under Jest; tests read the calls.
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(async () => undefined),
  deactivateKeepAwake: jest.fn(async () => undefined),
}));
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

// Question 771: the local rest-end notification.
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async () => 'reps-rest-end'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

// Task 1072: the intro's player has no native view under Jest; the clip never ends by itself there.
jest.mock('expo-video', () => ({
  useVideoPlayer: () => ({ addListener: () => ({ remove: () => undefined }) }),
  VideoView: () => null,
}));

// Task 1074: the sign-in barbell is a Skia shader, which has no native side under Jest; it is decoration.
jest.mock('../src/features/identity/SignInScene.tsx', () => ({ SignInScene: () => null, LIFT_MS: 0 }));

// Tasks 896, 897, 909: the print and view-capture modules have no native side under Jest.
jest.mock('expo-print', () => ({ printAsync: jest.fn(async () => undefined) }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => '') }));

// The preset's Modal mock drops a hidden Modal without saying so; on iOS `onDismiss` then fires, and the kit's MenuButton
// runs the chosen action from it. This mock does the same.
jest.mock('react-native/Libraries/Modal/Modal', () => {
  const React = jest.requireActual('react');
  function Modal({ visible = true, ...props }: { visible?: boolean; onDismiss?: () => void; children?: unknown }) {
    const shown = React.useRef(visible);
    React.useEffect(() => {
      if (shown.current && !visible) props.onDismiss?.();
      shown.current = visible;
    });
    return visible ? React.createElement('Modal', { ...props, visible }) : null;
  }
  return { __esModule: true, default: Modal };
});

// Task 760: the drag libraries have no native side under Jest. The sortable list is a plain view, its handle too.
jest.mock('react-native-sortables', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: { Flex: View, Handle: View } };
});
jest.mock('react-native-gesture-handler', () => ({
  GestureHandlerRootView: jest.requireActual('react-native').View,
}));
