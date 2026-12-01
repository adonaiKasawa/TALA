import {
  Injectable,
  NotFoundException,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import type { Principal } from '../auth/auth.metadata.js';
import type { Prisma, Video } from '../generated/prisma/client.js';
import { FeedService } from '../feed/feed.service.js';
import { BillingService } from '../billing/billing.service.js';
import { cursorDecode, cursorEncode } from '../feed/feed.schema.js';
import { MuxService } from '../videos/mux.service.js';
import {
  creatorQuery,
  creatorCommentsQuery,
  range,
  statusGroups,
} from './creator.schema.js';
import { lockActiveVideo } from '../videos/video-lock.js';
import { utcDay } from './metrics.js';
import type { z } from 'zod';
@Injectable()
export class CreatorService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  constructor(
    private readonly feed: FeedService,
    private readonly mux: MuxService,
    private readonly billing: BillingService,
  ) {}
  onModuleInit() {
    this.timer = setInterval(() => {
      const before = utcDay(new Date(Date.now() - 90 * 86400000));
      void Promise.all([
        this.feed.db.creatorVideoDay.deleteMany({
          where: { day: { lt: before } },
        }),
        this.feed.db.creatorAcquisition.deleteMany({
          where: { createdAt: { lt: before } },
        }),
      ]).catch(() => {});
    }, 3600000);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  private async owner(actor: Principal) {
    const me = (await this.feed.viewer(actor, true))!;
    if (me.suspended) throw new NotFoundException('Compte indisponible.');
    return {
      me,
      where: {
        profileId: me.id,
        issuer: actor.issuer,
        subject: actor.subject,
        status: { not: 'deleted' as const },
      },
    };
  }
  async overview(actor: Principal, days: number) {
    const { me } = await this.owner(actor),
      { start, now } = range(days),
      db = this.feed.db;
    const [state, videos, daily, acquisitions, followers] =
      await db.$transaction(
        [
          db.creatorAnalyticsState.findUniqueOrThrow({
            where: { id: 'default' },
          }),
          db.$queryRaw<
            { kind: string; status: string; count: bigint; views: bigint }[]
          >`SELECT kind, status::text AS status, COUNT(*)::bigint AS count, COALESCE(SUM("viewCount"),0)::bigint AS views
        FROM "Video" WHERE "profileId"=${me.id} AND issuer=${actor.issuer} AND subject=${actor.subject} AND status <> 'deleted' GROUP BY kind, status`,
          db.$queryRaw<
            { day: Date; kind: string; views: bigint; watchedMs: bigint }[]
          >`
        SELECT d.day, v.kind, SUM(d.views)::bigint AS views, SUM(d."watchedMs")::bigint AS "watchedMs"
        FROM "CreatorVideoDay" d JOIN "Video" v ON v.id=d."videoId"
        WHERE d."creatorId"=${me.id} AND v."profileId"=${me.id} AND v.issuer=${
          actor.issuer
        } AND v.subject=${actor.subject}
          AND v.status <> 'deleted' AND d.day >= ${start} AND d.day <= ${utcDay(
            now,
          )} GROUP BY d.day, v.kind`,
          db.$queryRaw<
            { count: bigint }[]
          >`SELECT COUNT(DISTINCT a."followerId")::bigint AS count
        FROM "CreatorAcquisition" a JOIN "Profile" p ON p.id=a."followerId"
        WHERE a."creatorId"=${me.id} AND a."createdAt">=${start} AND a."createdAt"<=${now} AND NOT p.suspended`,
          db.creatorRelation.count({
            where: { toId: me.id, kind: 'follow', from: { suspended: false } },
          }),
        ],
        { isolationLevel: 'RepeatableRead' },
      );
    const totals = (kind?: string) => {
      const groups = videos.filter((video) => !kind || video.kind === kind),
        rows = daily.filter((row) => !kind || row.kind === kind);
      return {
        videos: Number(groups.reduce((sum, video) => sum + video.count, 0n)),
        lifetimeViews: Number(
          groups.reduce((sum, video) => sum + video.views, 0n),
        ),
        views: Number(rows.reduce((sum, row) => sum + row.views, 0n)),
        watchSeconds: Number(
          rows.reduce((sum, row) => sum + row.watchedMs, 0n) / 1000n,
        ),
      };
    };
    const series = Array.from({ length: days }, (_, index) => {
      const day = new Date(start.getTime() + index * 86400000),
        rows = daily.filter((row) => row.day.getTime() === day.getTime());
      return {
        day: day.toISOString().slice(0, 10),
        views: Number(rows.reduce((sum, row) => sum + row.views, 0n)),
        watchSeconds: Number(
          rows.reduce((sum, row) => sum + row.watchedMs, 0n) / 1000n,
        ),
      };
    });
    return {
      period: {
        days,
        start,
        end: now,
        trackingStartedAt: state.startedAt,
        timeZone: 'UTC',
      },
      totals: {
        ...totals(),
        followers,
        followersGained: Number(acquisitions[0].count),
      },
      formats: { short: totals('short'), long: totals('long') },
      statuses: Object.fromEntries(
        Object.entries(statusGroups).map(([key, values]) => [
          key,
          Number(
            videos
              .filter((video) =>
                (values as readonly string[]).includes(video.status),
              )
              .reduce((sum, video) => sum + video.count, 0n),
          ),
        ]),
      ),
      series,
      monetization: {
        available: this.billing.config.enabled,
        estimated: null,
        validated: null,
        availableBalance: null,
        paid: null,
        currency: this.billing.config.enabled ? 'USD' : null,
        wallet: this.billing.config.enabled
          ? (await this.billing.summary(actor)).wallet
          : null,
      },
      moderation: { available: false },
    };
  }
  async videos(actor: Principal, input: z.infer<typeof creatorQuery>) {
    const { me, where: owned } = await this.owner(actor),
      { start, now } = range(Number(input.days));
    const scope = JSON.stringify([
      'creator',
      me.id,
      input.status,
      input.kind,
      input.q,
      input.days,
    ]);
    const after = cursorDecode(input.cursor, scope);
    const where: Prisma.VideoWhereInput = {
      ...owned,
      ...(input.status !== 'all'
        ? { status: { in: [...statusGroups[input.status]] } }
        : {}),
      ...(input.kind !== 'all' ? { kind: input.kind } : {}),
      ...(input.q ? { title: { contains: input.q, mode: 'insensitive' } } : {}),
    };
    const [rows, total] = await this.feed.db.$transaction(
      [
        this.feed.db.video.findMany({
          where: {
            ...where,
            ...(after
              ? {
                  OR: [
                    { createdAt: { lt: new Date(after.at) } },
                    { createdAt: new Date(after.at), id: { lt: after.id } },
                  ],
                }
              : {}),
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 21,
          include: {
            creatorMetrics: {
              where: { day: { gte: start, lte: utcDay(now) } },
              select: { views: true, watchedMs: true },
            },
          },
        }),
        this.feed.db.video.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    const items = rows.slice(0, 20),
      last = items.at(-1);
    return {
      items: await Promise.all(
        items.map(async (video) => ({
          ...(await this.view(video)),
          periodViews: video.creatorMetrics.reduce(
            (sum, row) => sum + row.views,
            0,
          ),
          watchSeconds: Number(
            video.creatorMetrics.reduce((sum, row) => sum + row.watchedMs, 0n) /
              1000n,
          ),
        })),
      ),
      total,
      nextCursor:
        rows.length > 20 && last
          ? cursorEncode(last.id, last.createdAt, scope)
          : null,
    };
  }
  async comments(
    actor: Principal,
    input: z.infer<typeof creatorCommentsQuery>,
  ) {
    const { me, where: owned } = await this.owner(actor);
    const scope = JSON.stringify([
      'creator-comments',
      me.id,
      input.filter,
      input.videoId || '',
      input.q,
    ]);
    const after = cursorDecode(input.cursor, scope);
    const rows = await this.feed.db.videoComment.findMany({
      where: {
        video: { ...owned, ...(input.videoId ? { id: input.videoId } : {}) },
        ...(input.filter === 'pinned' ? { pinned: true } : {}),
        ...(input.filter === 'restricted'
          ? {
              profile: {
                relationsTo: { some: { fromId: me.id, kind: 'restrict' } },
              },
            }
          : {}),
        ...(input.q
          ? { text: { contains: input.q, mode: 'insensitive' as const } }
          : {}),
        ...(after
          ? {
              OR: [
                { createdAt: { lt: new Date(after.at) } },
                { createdAt: new Date(after.at), id: { lt: after.id } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        text: true,
        pinned: true,
        parentId: true,
        createdAt: true,
        video: { select: { id: true, title: true, kind: true } },
        profile: { select: { id: true, username: true, displayName: true } },
        _count: { select: { replies: true, likes: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 21,
    });
    const page = rows.slice(0, 20);
    const restricted = await this.feed.db.creatorRelation.findMany({
      where: {
        fromId: me.id,
        kind: 'restrict',
        toId: { in: page.map((row) => row.profile.id) },
      },
      select: { toId: true },
    });
    const last = page.at(-1);
    return {
      items: page.map(({ profile, _count, ...row }) => ({
        ...row,
        author: profile,
        likes: _count.likes,
        replies: _count.replies,
        restricted: restricted.some((relation) => relation.toId === profile.id),
        own: profile.id === me.id,
      })),
      nextCursor:
        rows.length > 20 && last
          ? cursorEncode(last.id, last.createdAt, scope)
          : null,
    };
  }
  async moderateComment(id: string, pinned: boolean | null, actor: Principal) {
    const { where: owned } = await this.owner(actor);
    return this.feed.db.$transaction(async (tx) => {
      const row = await tx.videoComment.findFirst({
        where: { id, video: owned },
      });
      if (!row) throw new NotFoundException('Commentaire indisponible.');
      await lockActiveVideo(tx, row.videoId);
      if (pinned === null) {
        await tx.videoComment.deleteMany({ where: { id: row.id } });
        return { deleted: true };
      }
      if (pinned)
        await tx.videoComment.updateMany({
          where: { videoId: row.videoId, pinned: true },
          data: { pinned: false },
        });
      const changed = await tx.videoComment.updateMany({
        where: { id: row.id },
        data: { pinned },
      });
      if (!changed.count)
        throw new NotFoundException('Commentaire indisponible.');
      return { pinned };
    });
  }
  private async view(video: Video) {
    let thumbnail: string | null = null;
    if (
      ['ready', 'published'].includes(video.status) &&
      this.feed.videos.config.enabled
    ) {
      try {
        thumbnail =
          video.driver === 'mux'
            ? (await this.mux.playback(video)).thumbnail
            : this.feed.videos.localUrl(video.id, 'thumbnail');
      } catch {
        /* An unavailable thumbnail must not hide the creator's inventory. */
      }
    }
    return {
      id: video.id,
      title: video.title,
      description: video.description,
      kind: video.kind,
      status: video.status,
      visibility: video.visibility,
      createdAt: video.createdAt,
      publishedAt: video.publishedAt,
      duration: video.duration,
      lifetimeViews: video.viewCount,
      thumbnail,
      uploadedBytes: video.uploadedBytes,
      size: video.expectedBytes,
      moderation: null,
    };
  }
}
