// Jest set-up (Task 721): AsyncStorage has no native module under Jest; every suite gets its in-memory mock (the layout
// and the appearance provider import it). A suite may still mock it itself.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
