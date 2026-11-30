import { PushConfig } from './push-config.service';
import { registerDevice } from './notification.schema';
import { mentionedUsernames } from './mentions';
test('les mentions gèrent ponctuation, points internes et répétitions sans notifier une adresse email', () => {
  expect(
    mentionedUsernames(
      'Bonjour @Nadia. @nadia, @adonai.mbula ! Email test@example.com',
    ),
  ).toEqual(['nadia', 'adonai.mbula']);
  expect(mentionedUsernames('@' + 'x'.repeat(31))).toEqual([]);
});

test('les abonnements push refusent les destinations locales ou arbitraires', () => {
  const subscription = {
    transport: 'web',
    platform: 'web',
    subscription: {
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
      keys: { p256dh: 'a'.repeat(87), auth: 'b'.repeat(22) },
    },
  };
  expect(registerDevice.safeParse(subscription).success).toBe(true);
  for (const endpoint of [
    'http://127.0.0.1/private',
    'https://localhost/private',
    'https://fcm.googleapis.com.evil.test/x',
    'https://user:pass@fcm.googleapis.com/x',
    'https://fcm.googleapis.com:4001/x',
  ]) {
    expect(
      registerDevice.safeParse({
        ...subscription,
        subscription: { ...subscription.subscription, endpoint },
      }).success,
    ).toBe(false);
  }
});
test('les jetons des appareils sont chiffrés et les données altérées sont rejetées', () => {
  const config = Object.create(PushConfig.prototype) as PushConfig;
  Object.assign(config, { keys: { encryptionKey: 'a'.repeat(64) } });
  const token = { token: 'jeton-prive-appareil' },
    first = config.encrypt(token),
    second = config.encrypt(token);
  expect(first).not.toContain(token.token);
  expect(first).not.toBe(second);
  expect(config.decrypt(first)).toEqual(token);
  const parts = first.split('.');
  parts[1] = Buffer.alloc(16).toString('base64url');
  expect(() => config.decrypt(parts.join('.'))).toThrow();
});
