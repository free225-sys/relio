// Les modules natifs n'existent pas sous Jest : on utilise les doublures fournies.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
