import { createHash } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import type { Principal } from '../auth/auth.metadata.js';

export const POLICY = Object.freeze({
  version: 'tala-usd-v1',
  currency: 'USD',
  subscriptionMinor: '500',
  commissionBps: 3000,
  minimumWithdrawalMinor: '20000',
  maturityHours: 48,
  withdrawalDelayHours: 48,
  renewal: 'manual',
});
export const DELAY = 48 * 3600000;
export const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
export const ownerKey = (actor: Pick<Principal, 'issuer' | 'subject'>) =>
  hash(actor.issuer + '\0' + actor.subject);
export function minor(value: string): bigint {
  if (!/^(0|[1-9]\d{0,6})(\.\d{1,2})?$/.test(value))
    throw new BadRequestException('Montant USD invalide.');
  const [whole, fraction = ''] = value.split('.');
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (result <= 0n) throw new BadRequestException('Montant positif requis.');
  return result;
}
export const decimal = (value: bigint) =>
  `${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`;
export function split(amount: bigint) {
  const commission = (amount * 3000n + 5000n) / 10000n;
  return {
    amountMinor: amount,
    netMinor: amount - commission,
    commissionMinor: commission,
  };
}
export function nextMonth(start: Date): Date {
  const result = new Date(start);
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + 1);
  const last = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(start.getUTCDate(), last));
  return result;
}
