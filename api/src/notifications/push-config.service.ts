import { Injectable } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { z } from 'zod';

@Injectable()
export class PushConfig {
  readonly web = process.env.PUSH_WEB_ENABLED === 'true';
  readonly fcm = process.env.PUSH_FCM_ENABLED === 'true';
  readonly keys?: {
    encryptionKey: string;
    publicKey: string;
    privateKey: string;
    subject: string;
  };
  readonly firebase?: {
    project_id: string;
    client_email: string;
    private_key: string;
  };
  constructor() {
    if (this.web || this.fcm) {
      this.keys = z
        .object({
          encryptionKey: z.string().regex(/^[a-f0-9]{64}$/i),
          publicKey: z.string().min(40),
          privateKey: z.string().min(20),
          subject: z.string().regex(/^(mailto:|https:\/\/)/),
        })
        .parse(
          JSON.parse(
            readFileSync(
              process.env.PUSH_KEYS_PATH || '.local/push-keys.json',
              'utf8',
            ),
          ),
        );
    }
    if (this.fcm)
      this.firebase = z
        .object({
          project_id: z.string().regex(/^[a-z0-9-]{6,64}$/),
          client_email: z.email(),
          private_key: z.string().includes('PRIVATE KEY'),
        })
        .parse(
          JSON.parse(
            readFileSync(
              process.env.PUSH_FIREBASE_CREDENTIALS_PATH || '',
              'utf8',
            ),
          ),
        );
  }
  encrypt(data: unknown) {
    if (!this.keys) throw new Error('Push non configuré.');
    const iv = randomBytes(12),
      cipher = createCipheriv(
        'aes-256-gcm',
        Buffer.from(this.keys.encryptionKey, 'hex'),
        iv,
      );
    const content = Buffer.concat([
      cipher.update(JSON.stringify(data), 'utf8'),
      cipher.final(),
    ]);
    return [iv, cipher.getAuthTag(), content]
      .map((value) => value.toString('base64url'))
      .join('.');
  }
  decrypt(secret: string): unknown {
    if (!this.keys) throw new Error('Push non configuré.');
    const [iv, tag, content] = secret
      .split('.')
      .map((value) => Buffer.from(value, 'base64url'));
    const cipher = createDecipheriv(
      'aes-256-gcm',
      Buffer.from(this.keys.encryptionKey, 'hex'),
      iv,
    );
    cipher.setAuthTag(tag);
    return JSON.parse(
      Buffer.concat([cipher.update(content), cipher.final()]).toString('utf8'),
    );
  }
  capabilities() {
    return {
      web: this.web,
      fcm: this.fcm,
      publicKey: this.web ? this.keys?.publicKey : undefined,
    };
  }
}
