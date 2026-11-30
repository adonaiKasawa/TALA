import { Injectable } from '@nestjs/common';
import { importPKCS8, SignJWT } from 'jose';
import webpush from 'web-push';
import { z } from 'zod';
import { PushConfig } from './push-config.service.js';
import { registerDevice } from './notification.schema.js';

export class DeliveryError extends Error {
  constructor(
    readonly code: string,
    readonly permanent = false,
    readonly invalidDevice = false,
  ) {
    super(code);
  }
}
@Injectable()
export class PushTransport {
  private access?: { token: string; until: number };
  private refreshing?: Promise<string>;
  constructor(private readonly config: PushConfig) {}
  private async googleToken() {
    if (this.access && this.access.until > Date.now() + 60000)
      return this.access.token;
    if (this.refreshing) return this.refreshing;
    this.refreshing = (async () => {
      const account = this.config.firebase;
      if (!account) throw new DeliveryError('FCM_DISABLED', true);
      const key = await importPKCS8(account.private_key, 'RS256');
      const assertion = await new SignJWT({
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
      })
        .setProtectedHeader({ alg: 'RS256' })
        .setIssuer(account.client_email)
        .setSubject(account.client_email)
        .setAudience('https://oauth2.googleapis.com/token')
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(key);
      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        redirect: 'error',
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok)
        throw new DeliveryError(
          'FCM_AUTH_' + response.status,
          response.status >= 400 &&
            response.status < 500 &&
            response.status !== 429,
        );
      const result = z
        .object({
          access_token: z.string().min(1),
          expires_in: z.number().min(60).max(86400),
        })
        .parse(await response.json());
      this.access = {
        token: result.access_token,
        until: Date.now() + result.expires_in * 1000,
      };
      return result.access_token;
    })();
    try {
      return await this.refreshing;
    } finally {
      this.refreshing = undefined;
    }
  }
  async send(
    device: { transport: string; secret: string },
    notificationId: string,
  ) {
    const message = {
      title: 'TALA',
      body: 'Une nouvelle activité vous attend.',
      notificationId,
    };
    if (device.transport === 'web') {
      if (!this.config.web || !this.config.keys)
        throw new DeliveryError('WEB_PUSH_DISABLED', true);
      const parsed = registerDevice.parse({
        transport: 'web',
        platform: 'web',
        subscription: this.config.decrypt(device.secret),
      });
      if (parsed.transport !== 'web')
        throw new DeliveryError('INVALID_DEVICE', true, true);
      try {
        await webpush.sendNotification(
          parsed.subscription,
          JSON.stringify(message),
          {
            TTL: 3600,
            timeout: 10000,
            vapidDetails: {
              subject: this.config.keys.subject,
              publicKey: this.config.keys.publicKey,
              privateKey: this.config.keys.privateKey,
            },
          },
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        throw new DeliveryError(
          'WEB_PUSH_' + (status || 'NETWORK'),
          !!status && status >= 400 && status < 500 && status !== 429,
          status === 404 || status === 410,
        );
      }
      return;
    }
    if (device.transport !== 'fcm' || !this.config.fcm || !this.config.firebase)
      throw new DeliveryError('FCM_DISABLED', true);
    const { token } = z
      .object({ token: z.string().min(20).max(4096) })
      .parse(this.config.decrypt(device.secret));
    const access = await this.googleToken();
    const response = await fetch(
      'https://fcm.googleapis.com/v1/projects/' +
        this.config.firebase.project_id +
        '/messages:send',
      {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        headers: {
          authorization: 'Bearer ' + access,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: message.title, body: message.body },
            data: { notificationId },
            android: {
              notification: {
                channel_id: 'tala_activity',
                tag: notificationId,
              },
            },
            apns: {
              headers: { 'apns-collapse-id': notificationId },
              payload: { aps: { sound: 'default' } },
            },
          },
        }),
      },
    );
    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as {
        error?: { details?: { errorCode?: string }[] };
      };
      const invalid =
        error.error?.details?.some(
          (item) => item.errorCode === 'UNREGISTERED',
        ) || false;
      if (response.status === 401) this.access = undefined;
      throw new DeliveryError(
        'FCM_' + response.status,
        invalid ||
          (response.status >= 400 &&
            response.status < 500 &&
            response.status !== 429 &&
            response.status !== 401),
        invalid,
      );
    }
  }
}
