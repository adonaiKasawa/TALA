import { Injectable, HttpException, NotFoundException } from '@nestjs/common';
import { Database } from '../database/database.service.js';
import type { Principal } from '../auth/auth.metadata.js';
import { ownerKey } from './policy.js';

@Injectable()
export class BillingAccess {
  constructor(private readonly db: Database) {}
  async assertVideoAccess(
    video: { id: string; issuer: string; subject: string },
    actor?: Principal,
  ) {
    if (actor?.issuer === video.issuer && actor?.subject === video.subject)
      return;
    const offer = await this.db.billingVideoOffer.findUnique({
      where: { videoId: video.id },
    });
    if (!offer?.exclusive) return;
    if (
      actor &&
      (await this.db.billingGrant.count({
        where: {
          ownerKey: ownerKey(actor),
          kind: 'video',
          videoId: video.id,
          revokedAt: null,
          startsAt: { lte: new Date() },
        },
      }))
    )
      return;
    throw new HttpException(
      {
        message: 'Cette vidéo nécessite un achat.',
        code: 'VIDEO_PURCHASE_REQUIRED',
        videoId: video.id,
        amountMinor: offer.amountMinor.toString(),
        currency: 'USD',
      },
      402,
    );
  }
  // The same visibility rules protect offer discovery and media delivery.
  async readable(id: string, actor?: Principal) {
    const v = await this.db.video.findUnique({
      where: { id },
      include: { profile: true },
    });
    const own = actor?.issuer === v?.issuer && actor?.subject === v?.subject;
    const viewer = actor
      ? await this.db.profile.findUnique({
          where: {
            issuer_subject: { issuer: actor.issuer, subject: actor.subject },
          },
        })
      : null;
    const relations =
      viewer && v?.profileId
        ? await this.db.creatorRelation.findMany({
            where: {
              OR: [
                { fromId: viewer.id, toId: v.profileId },
                { fromId: v.profileId, toId: viewer.id, kind: 'block' },
              ],
            },
          })
        : [];
    if (
      !v ||
      !['ready', 'published'].includes(v.status) ||
      v.profile?.suspended ||
      (!own &&
        (v.status !== 'published' ||
          v.visibility === 'private' ||
          !v.profile ||
          relations.some((r) => r.kind === 'block') ||
          (v.profile.isPrivate &&
            !relations.some(
              (r) => r.kind === 'follow' && r.fromId === viewer?.id,
            ))))
    )
      throw new NotFoundException('Vidéo indisponible.');
    return v;
  }
}
