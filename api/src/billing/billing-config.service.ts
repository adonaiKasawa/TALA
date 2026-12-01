import {
  Injectable,
  ServiceUnavailableException,
  ForbiddenException,
} from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { Principal } from '../auth/auth.metadata.js';
import { requireRole } from '../auth/permissions.js';

@Injectable()
export class BillingConfig {
  readonly enabled = process.env.BILLING_ENABLED === 'true';
  readonly payouts =
    process.env.FLEXPAY_PAYOUTS_ENABLED === 'true' &&
    process.env.FLEXPAY_PAYOUT_CONTRACT_VERIFIED === 'true';
  readonly base = process.env.FLEXPAY_BASE_URL || '';
  readonly merchant = process.env.FLEXPAY_MERCHANT || '';
  readonly token = process.env.FLEXPAY_TOKEN || '';
  readonly callback = process.env.FLEXPAY_CALLBACK_URL || '';
  readonly clients = (process.env.BILLING_WEB_CLIENT_IDS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  readonly financeSubjects = (process.env.BILLING_FINANCE_SUBJECTS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  private readonly key = process.env.BILLING_DATA_KEY || '';
  constructor() {
    if (!this.enabled) return;
    if (
      !/^[a-f0-9]{64}$/i.test(this.key) ||
      !/^[a-f0-9]{64}$/i.test(process.env.IDENTITY_SYNC_KEY || '') ||
      !this.merchant ||
      !this.token ||
      !this.clients.length
    )
      throw new Error('Configuration monétisation incomplète.');
    if (this.payouts && !this.financeSubjects.length)
      throw new Error('Habilitations financières requises pour les retraits.');
    for (const text of [this.base, this.callback]) {
      const url = new URL(text);
      const localTest =
        process.env.NODE_ENV === 'test' &&
        url.protocol === 'http:' &&
        url.hostname === '127.0.0.1';
      if (
        (!localTest && url.protocol !== 'https:') ||
        url.username ||
        url.password ||
        url.hash ||
        url.search
      )
        throw new Error('HTTPS FlexPay requis.');
    }
    if (new URL(this.base).pathname !== '/')
      throw new Error('Origine FlexPay requise.');
  }
  requireEnabled() {
    if (!this.enabled)
      throw new ServiceUnavailableException('Paiements non activés.');
  }
  checkout(actor: Principal) {
    this.requireEnabled();
    if (!this.clients.includes(actor.clientId))
      throw new ForbiddenException('Achat indisponible pour ce client.');
  }
  finance(actor: Principal) {
    this.requireEnabled();
    requireRole(actor, ['admin'], true);
    if (!this.financeSubjects.includes(actor.subject))
      throw new ForbiddenException('Habilitation financière requise.');
  }
  encrypt(text: string, context: string) {
    const iv = randomBytes(12),
      cipher = createCipheriv('aes-256-gcm', Buffer.from(this.key, 'hex'), iv);
    cipher.setAAD(Buffer.from(context));
    const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), data]
      .map((v) => v.toString('base64url'))
      .join('.');
  }
  decrypt(value: string, context: string) {
    const [iv, tag, data] = value
      .split('.')
      .map((v) => Buffer.from(v, 'base64url'));
    const cipher = createDecipheriv(
      'aes-256-gcm',
      Buffer.from(this.key, 'hex'),
      iv,
    );
    cipher.setAAD(Buffer.from(context));
    cipher.setAuthTag(tag);
    return Buffer.concat([cipher.update(data), cipher.final()]).toString(
      'utf8',
    );
  }
}
