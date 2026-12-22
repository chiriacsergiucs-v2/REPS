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
