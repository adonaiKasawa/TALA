import { PermissionsAndroid, Platform } from 'react-native';
import BlobUtil from 'react-native-blob-util';
import { request } from '../services/session';
import { loadFirebase as firebase } from './firebase-client';

const path = BlobUtil.fs.dirs.DocumentDir + '/tala-push-device.json';
type Registration = { id: string };
const stored = async (): Promise<Registration | null> => {
  try {
    return JSON.parse(await BlobUtil.fs.readFile(path, 'utf8'));
  } catch {
    return null;
  }
};
let generation = 0;
let registering: Promise<unknown> = Promise.resolve();
async function register(token: string, expected: number) {
  if (expected !== generation) return;
  const previous = await stored();
  const device = (await request('/me/push-devices', 'api', 'PUT', {
    transport: 'fcm',
    platform: Platform.OS,
    token,
  })) as Registration;
  if (expected !== generation) {
    await request('/me/push-devices/' + device.id, 'api', 'DELETE').catch(
      () => {},
    );
    return;
  }
  await BlobUtil.fs.writeFile(path, JSON.stringify(device), 'utf8');
  if (previous && previous.id !== device.id)
    await request('/me/push-devices/' + previous.id, 'api', 'DELETE');
}
export async function enablePush() {
  const expected = generation;
  const available = await firebase();
  if (!available)
    throw new Error(
      'Les notifications sur cet appareil ne sont pas encore configurées.',
    );
  const { sdk, messaging } = available;
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    if (
      (await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      )) !== PermissionsAndroid.RESULTS.GRANTED
    )
      throw new Error(
        'Autorisez les notifications dans les réglages de votre téléphone pour les recevoir.',
      );
  } else if (Platform.OS === 'ios') {
    const permission = await sdk.requestPermission(messaging);
    if (
      permission !== sdk.AuthorizationStatus.AUTHORIZED &&
      permission !== sdk.AuthorizationStatus.PROVISIONAL
    )
      throw new Error('Notifications non autorisées sur cet appareil.');
  }
  if (expected !== generation) throw new Error('Activation interrompue.');
  await sdk.setAutoInitEnabled(messaging, true);
  try {
    if (Platform.OS === 'ios')
      await sdk.registerDeviceForRemoteMessages(messaging);
    await register(await sdk.getToken(messaging), expected);
  } catch (error) {
    await sdk.setAutoInitEnabled(messaging, false);
    await sdk.deleteToken(messaging).catch(() => {});
    throw error;
  }
}
export async function disablePush() {
  generation++;
  await registering.catch(() => {});
  const previous = await stored();
  const available = await firebase();
  // Invalidate the token even if the API cannot be reached during logout.
  try {
    if (previous)
      await request('/me/push-devices/' + previous.id, 'api', 'DELETE');
  } finally {
    if (available) {
      await available.sdk
        .setAutoInitEnabled(available.messaging, false)
        .catch(() => {});
      await available.sdk.deleteToken(available.messaging).catch(() => {});
      if (Platform.OS === 'ios')
        await available.sdk
          .unregisterDeviceForRemoteMessages(available.messaging)
          .catch(() => {});
    }
    await BlobUtil.fs.unlink(path).catch(() => {});
  }
}
export async function listenPush(
  open: (id: string) => void,
  activity: () => void,
) {
  const available = await firebase();
  if (!available) return () => {};
  const { sdk, messaging } = available;
  const resolve = (
    message: { data?: { [key: string]: string | object } } | null,
  ) => {
    const id = message?.data?.notificationId;
    if (typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id)) open(id);
  };
  const refresh = sdk.onTokenRefresh(messaging, token => {
    const expected = generation;
    registering = registering
      .catch(() => {})
      .then(async () => {
        if (await stored()) await register(token, expected);
      })
      .catch(() => {});
  });
  const foreground = sdk.onMessage(messaging, () => activity());
  const opened = sdk.onNotificationOpenedApp(messaging, resolve);
  resolve(await sdk.getInitialNotification(messaging).catch(() => null));
  const expected = generation;
  registering = registering
    .catch(() => {})
    .then(async () => {
      if (expected !== generation || !(await stored())) return;
      const permission = await sdk.hasPermission(messaging);
      if (
        permission !== sdk.AuthorizationStatus.AUTHORIZED &&
        permission !== sdk.AuthorizationStatus.PROVISIONAL
      )
        return;
      if (Platform.OS === 'ios')
        await sdk.registerDeviceForRemoteMessages(messaging);
      await register(await sdk.getToken(messaging), expected);
    })
    .catch(() => {});
  return () => {
    refresh();
    foreground();
    opened();
  };
}
