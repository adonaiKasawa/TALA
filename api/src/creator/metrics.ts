import type { Prisma } from '../generated/prisma/client.js';
import { createHash } from 'node:crypto';
export const utcDay = (at: Date) =>
  new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
export async function recordWatch(
  tx: Prisma.TransactionClient,
  creatorId: string | null,
  videoId: string,
  watchedMs: number,
  newView: boolean,
) {
  if (!creatorId || (!watchedMs && !newView)) return;
  const day = utcDay(new Date());
  await tx.creatorVideoDay.upsert({
    where: { videoId_day: { videoId, day } },
    create: {
      creatorId,
      videoId,
      day,
      views: newView ? 1 : 0,
      watchedMs: BigInt(watchedMs),
    },
    update: {
      views: { increment: newView ? 1 : 0 },
      watchedMs: { increment: BigInt(watchedMs) },
    },
  });
}
export async function recordAcquisition(
  tx: Prisma.TransactionClient,
  followerId: string,
  creatorId: string,
) {
  const id = createHash('sha256')
    .update(
      JSON.stringify([creatorId, followerId, utcDay(new Date()).toISOString()]),
    )
    .digest('hex');
  await tx.creatorAcquisition.createMany({
    data: [{ id, creatorId, followerId }],
    skipDuplicates: true,
  });
}
