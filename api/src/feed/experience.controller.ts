import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { profileUsername } from '../profiles/profile.schema.js';
import {
  CurrentPrincipal,
  OptionalAuth,
  type Principal,
} from '../auth/auth.metadata.js';
import { FeedService } from './feed.service.js';
import { CommunityService } from './community.service.js';
import { NotificationsStore } from '../notifications/notifications.store.js';
import type { Prisma } from '../generated/prisma/client.js';

@Controller()
export class ExperienceController {
  constructor(
    private readonly feed: FeedService,
    private readonly community: CommunityService,
    private readonly notifications: NotificationsStore,
  ) {}
  @OptionalAuth() @Get('profiles/:username/overview') async overview(
    @Param('username') raw: string,
    @CurrentPrincipal() actor?: Principal,
  ) {
    const username = profileUsername.parse(raw),
      db = this.feed.db;
    const [profile, me] = await Promise.all([
      db.profile.findUnique({ where: { username } }),
      this.feed.viewer(actor),
    ]);
    if (!profile || profile.suspended || me?.suspended)
      throw new NotFoundException('Profil indisponible.');
    const own = me?.id === profile.id;
    const relations =
      me && !own
        ? await db.creatorRelation.findMany({
            where: {
              OR: [
                { fromId: me.id, toId: profile.id },
                { fromId: profile.id, toId: me.id },
              ],
            },
          })
        : [];
    if (relations.some((r) => r.kind === 'block'))
      throw new NotFoundException('Profil indisponible.');
    const mine = (kind: string) =>
      relations.some((r) => r.fromId === me?.id && r.kind === kind);
    const canViewContent = own || !profile.isPrivate || mine('follow');
    const base: Prisma.VideoWhereInput = {
      profileId: profile.id,
      status: 'published',
      ...(own ? {} : { visibility: 'public', trial: false }),
    };
    const [videos, followers, following, rows, pins] = canViewContent
      ? await Promise.all([
          db.video.count({ where: base }),
          db.creatorRelation.count({
            where: {
              toId: profile.id,
              kind: 'follow',
              from: { suspended: false },
            },
          }),
          db.creatorRelation.count({
            where: {
              fromId: profile.id,
              kind: 'follow',
              to: { suspended: false },
            },
          }),
          db.video.findMany({
            where: base,
            orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
            take: 24,
            select: { id: true },
          }),
          db.video.findMany({
            where: { ...base, pinnedRank: { not: null } },
            orderBy: { pinnedRank: 'asc' },
            take: 3,
            select: { id: true },
          }),
        ])
      : [null, null, null, [], []];
    const all = (await this.community.readableItems(
      [...new Set([...rows, ...pins].map((v) => v.id))],
      actor,
    )) as { id: string }[];
    const index = new Map(all.map((v) => [v.id, v]));
    return {
      profile: {
        id: profile.id,
        username: profile.username,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
        isPrivate: profile.isPrivate,
        verified: !!profile.verifiedAt,
        ...(canViewContent
          ? {
              bio: profile.bio,
              links: profile.links,
              category: profile.category,
              location: profile.location,
            }
          : {}),
      },
      own,
      canViewContent,
      canMessage:
        !!me &&
        !own &&
        canViewContent &&
        !relations.some((r) => r.kind === 'restrict'),
      relation: {
        following: mine('follow'),
        followRequested: mine('follow_request'),
        blocked: false,
        muted: mine('mute'),
        restricted: mine('restrict'),
      },
      counts: { videos, followers, following },
      items: rows.flatMap((v) => (index.get(v.id) ? [index.get(v.id)!] : [])),
      pinned: pins.flatMap((v) => (index.get(v.id) ? [index.get(v.id)!] : [])),
      limit: 24,
    };
  }
  @Get('me/inbox-overview') async inbox(@CurrentPrincipal() actor: Principal) {
    const me = (await this.feed.viewer(actor, true))!;
    if (me.suspended) throw new NotFoundException('Compte indisponible.');
    const db = this.feed.db;
    const relations = await db.creatorRelation.findMany({
      where: {
        kind: { in: ['block', 'restrict'] },
        OR: [{ fromId: me.id }, { toId: me.id }],
      },
    });
    const excluded = relations.map((r) =>
      r.fromId === me.id ? r.toId : r.fromId,
    );
    const threads: Prisma.DirectThreadWhereInput = {
      OR: [
        { leftId: me.id, rightId: { notIn: excluded } },
        { rightId: me.id, leftId: { notIn: excluded } },
      ],
      status: { not: 'declined' },
      left: { suspended: false },
      right: { suspended: false },
      NOT: {
        status: 'pending',
        requestFromId: { not: me.id },
        messages: { none: {} },
      },
    };
    const [messagesUnread, activitiesUnread, requests] = await Promise.all([
      db.directMessage.count({
        where: { thread: threads, senderId: { not: me.id }, readAt: null },
      }),
      db.notification.count({
        where: {
          ...this.notifications.visibleWhere(me.id),
          inApp: true,
          readAt: null,
        },
      }),
      db.directThread.count({
        where: {
          AND: [
            threads,
            {
              status: 'pending',
              requestFromId: { not: me.id },
              messages: { some: {} },
            },
          ],
        },
      }),
    ]);
    return {
      messagesUnread,
      activitiesUnread,
      requests,
      totalUnread: messagesUnread + activitiesUnread,
    };
  }
}
