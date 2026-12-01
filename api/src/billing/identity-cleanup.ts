import type { BillingTx } from './ledger.js';
import { moneyLock } from './ledger.js';
export async function removeBillingIdentity(tx: BillingTx, key: string) {
  await moneyLock(tx, key);
  await tx.billingGrant.updateMany({
    where: { ownerKey: key, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await tx.billingDestination.updateMany({
    where: { ownerKey: key },
    data: { state: 'revoked', phoneCipher: '', maskedPhone: 'Supprimé' },
  });
  await tx.billingVideoOffer.updateMany({
    where: { creatorKey: key },
    data: { active: false },
  });
  await tx.billingOperation.updateMany({
    where: {
      ownerKey: key,
      attemptedAt: null,
      status: { in: ['created', 'requested'] },
    },
    data: { status: 'cancelled', activeKey: null, phoneCipher: null },
  });
  await tx.billingOperation.updateMany({
    where: { ownerKey: key },
    data: { phoneCipher: null, ownerProfileId: null, maskedPhone: 'Supprimé' },
  });
}
