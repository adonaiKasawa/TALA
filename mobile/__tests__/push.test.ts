import { PermissionsAndroid, Platform } from 'react-native';
import { enablePush, disablePush, listenPush } from '../src/notifications/push';
import { request } from '../src/services/session';
const mockFiles = new Map<string, string>();
const mockApps = jest.fn((): unknown[] => []);
const mockSdk = {
  getMessaging: jest.fn(() => ({})),
  setAutoInitEnabled: jest.fn(async () => {}),
  getToken: jest.fn(async () => 'device_token_12345678901234567890'),
  deleteToken: jest.fn(async () => {}),
  requestPermission: jest.fn(async () => 1),
  hasPermission: jest.fn(async () => 1),
  AuthorizationStatus: { AUTHORIZED: 1, PROVISIONAL: 2 },
  onTokenRefresh: jest.fn(() => jest.fn()),
  onMessage: jest.fn(() => jest.fn()),
  onNotificationOpenedApp: jest.fn(() => jest.fn()),
  getInitialNotification: jest.fn(async () => null),
};
jest.mock('../src/notifications/firebase-client', () => ({
  loadFirebase: async () =>
    mockApps().length ? { sdk: mockSdk, messaging: {} } : null,
}));
jest.mock('react-native-blob-util', () => ({
  fs: {
    dirs: { DocumentDir: '/private' },
    readFile: jest.fn(async (path: string) => {
      if (!mockFiles.has(path)) throw Error('ENOENT');
      return mockFiles.get(path);
    }),
    writeFile: jest.fn(async (path: string, text: string) => {
      mockFiles.set(path, text);
    }),
    unlink: jest.fn(async (path: string) => {
      mockFiles.delete(path);
    }),
  },
}));
jest.mock('../src/services/session', () => ({ request: jest.fn() }));
const originalOS = Object.getOwnPropertyDescriptor(Platform, 'OS')!,
  originalVersion = Object.getOwnPropertyDescriptor(Platform, 'Version')!;
beforeEach(() => {
  mockFiles.clear();
  jest.clearAllMocks();
  mockApps.mockReturnValue([]);
  Object.defineProperty(Platform, 'OS', {
    configurable: true,
    value: 'android',
  });
  Object.defineProperty(Platform, 'Version', { configurable: true, value: 35 });
  (request as jest.Mock).mockResolvedValue({ id: 'own-device' });
});
afterAll(() => {
  Object.defineProperty(Platform, 'OS', originalOS);
  if (originalVersion)
    Object.defineProperty(Platform, 'Version', originalVersion);
});
test('sans Firebase, aucune permission ni enregistrement de jeton ; le listener est inactif', async () => {
  const permission = jest
    .spyOn(PermissionsAndroid, 'request')
    .mockResolvedValue('granted');
  await expect(enablePush()).rejects.toThrow('pas encore configurées');
  const cleanup = await listenPush(jest.fn(), jest.fn());
  cleanup();
  expect(permission).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
  permission.mockRestore();
});
test('consentement explicite, refus système, activation puis déconnexion invalident le jeton', async () => {
  mockApps.mockReturnValue([{}]);
  const permission = jest
    .spyOn(PermissionsAndroid, 'request')
    .mockResolvedValue('denied');
  await expect(enablePush()).rejects.toThrow('Autorisez');
  expect(request).not.toHaveBeenCalled();
  permission.mockResolvedValue('granted');
  await enablePush();
  expect(request).toHaveBeenCalledWith('/me/push-devices', 'api', 'PUT', {
    transport: 'fcm',
    platform: 'android',
    token: 'device_token_12345678901234567890',
  });
  await disablePush();
  expect(request).toHaveBeenCalledWith(
    '/me/push-devices/own-device',
    'api',
    'DELETE',
  );
  expect(mockSdk.setAutoInitEnabled).toHaveBeenLastCalledWith({}, false);
  expect(mockSdk.deleteToken).toHaveBeenCalled();
  expect(mockFiles.size).toBe(0);
  permission.mockRestore();
});
