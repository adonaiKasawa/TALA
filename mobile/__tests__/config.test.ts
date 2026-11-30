import { NativeModules } from 'react-native';

const originalDev = __DEV__;
afterEach(() => {
  (globalThis as unknown as { __DEV__: boolean }).__DEV__ = originalDev;
  delete NativeModules.StudioMedia;
  jest.resetModules();
});

test('la production sans domaines reste fermée, sans accès HTTP local', () => {
  (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;
  jest.resetModules();
  const configuration = require('../src/config');
  expect(configuration.allowLocalHttp).toBe(false);
  expect(() => configuration.config()).toThrow('pas encore configuré');
});

test('le développement garde les services locaux', () => {
  (globalThis as unknown as { __DEV__: boolean }).__DEV__ = true;
  jest.resetModules();
  const configuration = require('../src/config');
  expect(configuration.allowLocalHttp).toBe(true);
  expect(configuration.config().api).toBe('http://localhost:4001');
});

