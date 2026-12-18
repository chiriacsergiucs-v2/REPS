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
