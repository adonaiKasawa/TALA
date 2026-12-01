import type { Prisma } from '../generated/prisma/client.js';
export type BillingTx = Prisma.TransactionClient;
export async function moneyLock(tx: BillingTx, key: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'billing:' + key}, 0))`;
}
export const payable = (key: string) => 'creator:' + key;
export async function journal(
  tx: BillingTx,
  operationId: string,
  externalKey: string,
  entries: { account: string; amountMinor: bigint }[],
) {
  if (entries.reduce((s, e) => s + e.amountMinor, 0n) !== 0n)
    throw new Error('Unbalanced journal');
  const row = await tx.billingJournal.create({
    data: { operationId, externalKey, entries: { create: entries } },
  });
  await tx.billingJournal.update({
    where: { id: row.id },
    data: { sealed: true },
  });
}
export async function balance(tx: BillingTx, key: string, excludeId?: string) {
  await moneyLock(tx, key);
  const total = -(
    (
      await tx.billingEntry.aggregate({
        where: { account: payable(key) },
        _sum: { amountMinor: true },
      })
    )._sum.amountMinor || 0n
  );
  const immature = await tx.billingOperation.aggregate({
    where: {
      beneficiaryKey: key,
      kind: { in: ['tip', 'video'] },
      status: { in: ['paid', 'refund_pending'] },
      availableAt: { gt: new Date() },
    },
    _sum: { netMinor: true },
  });
  const reserved = await tx.billingOperation.aggregate({
    where: {
      ownerKey: key,
      kind: 'withdrawal',
      id: excludeId ? { not: excludeId } : undefined,
      status: {
        in: ['requested', 'dispatching', 'pending', 'unknown', 'review'],
      },
    },
    _sum: { amountMinor: true },
  });
  const cases = await tx.billingOperation.findMany({
    where: {
      beneficiaryKey: key,
      kind: { in: ['tip', 'video'] },
      status: { in: ['paid', 'refund_pending'] },
      OR: [
        { status: 'refund_pending' },
        { cases: { some: { status: 'open' } } },
      ],
    },
    select: { netMinor: true, availableAt: true },
  });
  const held = cases
    .filter((r) => r.availableAt && r.availableAt <= new Date())
    .reduce((s, r) => s + r.netMinor, 0n);
  const pendingMinor = immature._sum.netMinor || 0n,
    reservedMinor = reserved._sum.amountMinor || 0n;
  const available = total - pendingMinor - reservedMinor - held;
  return {
    totalMinor: total.toString(),
    pendingMinor: pendingMinor.toString(),
    reservedMinor: reservedMinor.toString(),
    heldMinor: held.toString(),
    availableMinor: (available > 0n ? available : 0n).toString(),
    currency: 'USD',
  };
}
