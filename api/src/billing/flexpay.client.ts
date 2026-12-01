import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { BillingConfig } from './billing-config.service.js';
import { decimal, minor } from './policy.js';
const remoteId = z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/);
const code = z.union([z.string(), z.number()]).transform(String);
const transaction = z.object({
  reference: z.string().max(120),
  orderNumber: remoteId.optional(),
  status: code.pipe(z.enum(['0', '1', '2', '3', '4', '5'])),
  amount: z.union([z.string(), z.number()]).transform(String),
  currency: z.literal('USD'),
  amountCustomer: z
    .union([z.string(), z.number()])
    .transform(String)
    .optional(),
});
export type VerifiedPayment = { status: string; customerMinor?: bigint };
@Injectable()
export class FlexPayClient {
  constructor(private readonly config: BillingConfig) {}
  private async request(path: string, body?: unknown): Promise<unknown> {
    const response = await fetch(new URL(path, this.config.base), {
      method: body ? 'POST' : 'GET',
      headers: {
        authorization: 'Bearer ' + this.config.token,
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });
    if (!response.ok || !response.body) throw new Error('flexpay_unavailable');
    const reader = response.body.getReader();
    let size = 0;
    const parts: Uint8Array[] = [];
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > 32768) throw new Error('flexpay_invalid');
        parts.push(part.value);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    return JSON.parse(Buffer.concat(parts).toString('utf8')) as unknown;
  }
  async send(input: {
    reference: string;
    amountMinor: bigint;
    phone: string;
    payout: boolean;
  }) {
    const result = z.object({ code, orderNumber: remoteId.optional() }).parse(
      await this.request(
        '/api/rest/v1/' +
          (input.payout ? 'merchantPayOutService' : 'paymentService'),
        {
          merchant: this.config.merchant,
          type: '1',
          phone: input.phone,
          reference: input.reference,
          amount: decimal(input.amountMinor),
          currency: 'USD',
          callbackUrl: this.config.callback,
        },
      ),
    );
    // Even an error response is not evidence that a POST is safe to replay.
    if (result.code !== '0' || !result.orderNumber)
      throw new Error('flexpay_unknown');
    return result.orderNumber;
  }
  async check(
    id: string,
    expected: { reference: string; amountMinor: bigint },
  ): Promise<VerifiedPayment> {
    remoteId.parse(id);
    const result = z
      .object({ code, transaction: transaction.nullable() })
      .parse(
        await this.request('/api/rest/v1/check/' + encodeURIComponent(id)),
      );
    if (result.code !== '0' || !result.transaction)
      throw new Error('flexpay_unverified');
    const t = result.transaction;
    if (
      t.reference !== expected.reference ||
      (t.orderNumber && t.orderNumber !== id) ||
      minor(t.amount) !== expected.amountMinor
    )
      throw new Error('flexpay_mismatch');
    return {
      status: t.status,
      customerMinor: t.amountCustomer ? minor(t.amountCustomer) : undefined,
    };
  }
}
