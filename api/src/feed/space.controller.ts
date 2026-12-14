import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Param,
  Query,
  NotFoundException,
  BadRequestException,
  HttpException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentPrincipal, type Principal } from '../auth/auth.metadata.js';
import { FeedService } from './feed.service.js';
import { CommunityService } from './community.service.js';
import type {
  DirectMessage,
  DirectThread,
  Prisma,
} from '../generated/prisma/client.js';

@Controller()
export class SpaceController {
  constructor(
    private readonly feed: FeedService,
    private readonly community: CommunityService,
  ) {}
  private async me(actor: Principal) {
    const me = (await this.feed.viewer(actor, true))!;
    if (me.suspended) throw new NotFoundException('Compte indisponible.');
    return me;
  }
  @Get('me/library') async library(
    @Query('tab') raw: unknown,
    @CurrentPrincipal() actor: Principal,
  ) {
    const tab = z
        .enum(['videos', 'reposts', 'favorites'])
        .default('videos')
        .parse(raw),
      me = await this.me(actor),
      db = this.feed.db;
    const [videos, reposts, favorites, followers, following] =
      await Promise.all([
        db.video.count({ where: { profileId: me.id, status: 'published' } }),
        db.repost.count({ where: { profileId: me.id } }),
        db.videoReaction.count({ where: { profileId: me.id, kind: 'save' } }),
        db.creatorRelation.count({ where: { toId: me.id, kind: 'follow' } }),
        db.creatorRelation.count({ where: { fromId: me.id, kind: 'follow' } }),
      ]);
    const ids =
      tab === 'videos'
        ? (
            await db.video.findMany({
              where: {
                profileId: me.id,
                status: { in: ['ready', 'published'] },
              },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              take: 100,
              select: { id: true },
            })
          ).map((v) => v.id)
        : tab === 'reposts'
          ? (
              await db.repost.findMany({
                where: { profileId: me.id },
                orderBy: [{ createdAt: 'desc' }, { videoId: 'desc' }],
                take: 100,
              })
            ).map((v) => v.videoId)
          : (
              await db.videoReaction.findMany({
                where: { profileId: me.id, kind: 'save' },
                orderBy: [{ createdAt: 'desc' }, { videoId: 'desc' }],
                take: 100,
              })
            ).map((v) => v.videoId);
    const readable = (await this.community.readableItems(ids, actor)) as {
      id: string;
    }[];
    return {
      stats: { videos, reposts, favorites, followers, following },
      items: readable,
      limit: 100,
      viewScope: 'cumulative',
    };
  }
  private async allowed(
    meId: string,
    peerId: string,
    requireFollow = false,
    db: Pick<Prisma.TransactionClient, 'profile' | 'creatorRelation'> = this
      .feed.db,
  ) {
    const peer = await db.profile.findFirst({
      where: { id: peerId, suspended: false },
    });
    const blocked = await db.creatorRelation.count({
      where: {
        OR: [
          { fromId: meId, toId: peerId },
          { fromId: peerId, toId: meId },
        ],
        kind: { in: ['block', 'restrict'] },
      },
    });
    if (!peer || blocked)
      throw new NotFoundException('Conversation indisponible.');
    if (
      requireFollow &&
      peer.isPrivate &&
      !(await db.creatorRelation.count({
        where: { fromId: meId, toId: peerId, kind: 'follow' },
      }))
    )
      throw new NotFoundException(
        'Abonnez-vous à ce compte privé avant de lui écrire.',
      );
    return peer;
  }
  private async thread(id: string, actor: Principal) {
    const me = await this.me(actor),
      t = await this.feed.db.directThread.findFirst({
        where: {
          id: z.uuid().parse(id),
          OR: [{ leftId: me.id }, { rightId: me.id }],
        },
      });
    if (!t) throw new NotFoundException('Conversation indisponible.');
    const peer = await this.allowed(
      me.id,
      t.leftId === me.id ? t.rightId : t.leftId,
    );
    return { me, t, peer };
  }
  private requestState(t: DirectThread, meId: string) {
    return {
      status: t.status,
      incomingRequest: t.status === 'pending' && t.requestFromId !== meId,
    };
  }
  private async messageView(message: DirectMessage, actor: Principal) {
    const { videoId, ...row } = message;
    if (!videoId) return { ...row, video: null };
    try {
      const video = await this.feed.requireReadable(videoId, actor);
      return {
        ...row,
        video: {
          available: true,
          id: video.id,
          title: video.title,
          kind: video.kind,
        },
      };
    } catch (error) {
      if (!(error instanceof NotFoundException)) throw error;
      return { ...row, video: { available: false } };
    }
  }
  @Get('me/conversations') async inbox(
    @CurrentPrincipal() actor: Principal,
    @Query('q') rawQ?: unknown,
    @Query('unreadOnly') rawUnread?: unknown,
  ) {
    const me = await this.me(actor);
    const q = z.string().trim().max(100).default('').parse(rawQ);
    const unreadOnly =
      z.enum(['true', 'false']).optional().parse(rawUnread) === 'true';
    const controls = await this.feed.db.creatorRelation.findMany({
      where: {
        OR: [{ fromId: me.id }, { toId: me.id }],
        kind: { in: ['block', 'restrict'] },
      },
    });
    const excluded = controls.map((r) =>
      r.fromId === me.id ? r.toId : r.fromId,
    );
    const rows = await this.feed.db.directThread.findMany({
      where: {
        OR: [
          { leftId: me.id, rightId: { notIn: excluded } },
          { rightId: me.id, leftId: { notIn: excluded } },
        ],
        status: { not: 'declined' },
        NOT: {
          status: 'pending',
          requestFromId: { not: me.id },
          messages: { none: {} },
        },
        left: { suspended: false },
        right: { suspended: false },
        AND: [
          ...(q
            ? [
                {
                  OR: [
                    {
                      leftId: me.id,
                      right: {
                        OR: [
                          {
                            username: {
                              contains: q,
                              mode: 'insensitive' as const,
                            },
                          },
                          {
                            displayName: {
                              contains: q,
                              mode: 'insensitive' as const,
                            },
                          },
                        ],
                      },
                    },
                    {
                      rightId: me.id,
                      left: {
                        OR: [
                          {
                            username: {
                              contains: q,
                              mode: 'insensitive' as const,
                            },
                          },
                          {
                            displayName: {
                              contains: q,
                              mode: 'insensitive' as const,
                            },
                          },
                        ],
                      },
                    },
                    {
                      messages: {
                        some: {
                          text: { contains: q, mode: 'insensitive' as const },
                        },
                      },
                    },
                  ],
                },
              ]
            : []),
          ...(unreadOnly
            ? [
                {
                  messages: {
                    some: { senderId: { not: me.id }, readAt: null },
                  },
                },
              ]
            : []),
        ],
      },
      include: {
        left: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
        right: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
        messages: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1 },
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
    const unread = await this.feed.db.directMessage.groupBy({
      by: ['threadId'],
      where: {
        threadId: { in: rows.map((t) => t.id) },
        senderId: { not: me.id },
        readAt: null,
      },
      _count: { _all: true },
    });
    return {
      items: await Promise.all(
        rows
          .filter(
            (t) =>
              t.status !== 'declined' &&
              !(
                t.status === 'pending' &&
                t.requestFromId !== me.id &&
                !t.messages.length
              ),
          )
          .map(async (t) => ({
            id: t.id,
            ...this.requestState(t, me.id),
            peer: t.leftId === me.id ? t.right : t.left,
            last: t.messages[0]
              ? await this.messageView(t.messages[0], actor)
              : null,
            unread: unread.find((r) => r.threadId === t.id)?._count._all || 0,
          })),
      ),
    };
  }
  @Post('me/conversations') async open(
    @Body() body: unknown,
    @CurrentPrincipal() actor: Principal,
  ) {
    const { username } = z
        .object({
          username: z
            .string()
            .regex(/^[a-zA-Z0-9_][a-zA-Z0-9_.]{1,28}[a-zA-Z0-9_]$/),
        })
        .strict()
        .parse(body),
      me = await this.me(actor),
      peer = await this.feed.db.profile.findUnique({ where: { username } });
    if (!peer || peer.id === me.id)
      throw new BadRequestException('Choisissez un autre créateur.');
    await this.allowed(me.id, peer.id, true);
    const [leftId, rightId] = [me.id, peer.id].sort();
    const known = await this.feed.db.creatorRelation.count({
      where: { fromId: peer.id, toId: me.id, kind: 'follow' },
    });
    const thread = await this.feed.db.directThread.upsert({
      where: { pairKey: leftId + ':' + rightId },
      create: {
        pairKey: leftId + ':' + rightId,
        leftId,
        rightId,
        status: known ? 'accepted' : 'pending',
        requestFromId: me.id,
      },
      update: {},
    });
    return { id: thread.id, ...this.requestState(thread, me.id) };
  }
  @Put('conversations/:id/request') async decideRequest(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentPrincipal() actor: Principal,
  ) {
    const { accept } = z.object({ accept: z.boolean() }).strict().parse(body);
    const { me, t, peer } = await this.thread(id, actor);
    return this.feed.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${[me.id, peer.id].sort().join('|')}, 0))`;
      await this.allowed(me.id, peer.id, false, tx);
      await tx.$queryRaw`SELECT id FROM "DirectThread" WHERE id=${t.id} FOR UPDATE`;
      const current = await tx.directThread.findUniqueOrThrow({
        where: { id: t.id },
      });
      if (!current.requestFromId || current.requestFromId === me.id)
        throw new ForbiddenException('Seul le destinataire peut décider.');
      const status = accept ? 'accepted' : 'declined';
      if (current.status !== 'pending' && current.status !== status)
        throw new ConflictException('Cette demande a déjà été traitée.');
      await tx.directThread.update({ where: { id: t.id }, data: { status } });
      return { status };
    });
  }
  @Get('conversations/:id/messages') async messages(
    @Param('id') id: string,
    @Query('before') raw: unknown,
    @CurrentPrincipal() actor: Principal,
  ) {
    const { me, t, peer } = await this.thread(id, actor),
      before = z.uuid().optional().parse(raw);
    if (
      before &&
      !(await this.feed.db.directMessage.count({
        where: { id: before, threadId: t.id },
      }))
    )
      throw new NotFoundException();
    const rows = await this.feed.db.directMessage.findMany({
      where: { threadId: t.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 51,
      ...(before ? { cursor: { id: before }, skip: 1 } : {}),
    });
    return {
      me: me.id,
      ...this.requestState(t, me.id),
      canSend:
        t.status === 'accepted' ||
        (t.status === 'pending' &&
          t.requestFromId === me.id &&
          rows.length === 0 &&
          !before),
      peer: {
        id: peer.id,
        username: peer.username,
        displayName: peer.displayName,
        avatarUrl: peer.avatarUrl,
      },
      items: await Promise.all(
        rows
          .slice(0, 50)
          .reverse()
          .map((row) => this.messageView(row, actor)),
      ),
      nextCursor: rows.length > 50 ? rows[49].id : null,
    };
  }
  @Put('conversations/:id/read') async read(
    @Param('id') id: string,
    @CurrentPrincipal() actor: Principal,
  ) {
    const { me, t } = await this.thread(id, actor);
    if (t.status !== 'accepted') return { read: false };
    await this.feed.db.directMessage.updateMany({
      where: { threadId: t.id, senderId: { not: me.id }, readAt: null },
      data: { readAt: new Date() },
    });
    return { read: true };
  }
  @Post('conversations/:id/messages') async write(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentPrincipal() actor: Principal,
  ) {
    const data = z
        .object({
          text: z.string().trim().max(2000).default(''),
          videoId: z.uuid().optional(),
          clientId: z.uuid(),
        })
        .strict()
        .refine(
          (value) => value.text.length > 0 || !!value.videoId,
          'Écrivez un message ou choisissez une vidéo.',
        )
        .parse(body),
      { me, t } = await this.thread(id, actor);
    await this.allowed(me.id, t.leftId === me.id ? t.rightId : t.leftId, true);
    if (data.videoId) await this.feed.requireReadable(data.videoId, actor);
    return this.feed.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'message:' + me.id},0))`;
      const peerId = t.leftId === me.id ? t.rightId : t.leftId;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${[me.id, peerId].sort().join('|')}, 0))`;
      await this.allowed(me.id, peerId, true, tx);
      await tx.$queryRaw`SELECT id FROM "DirectThread" WHERE id=${t.id} FOR UPDATE`;
      const current = await tx.directThread.findUniqueOrThrow({
        where: { id: t.id },
      });
      const existing = await tx.directMessage.findUnique({
        where: {
          threadId_senderId_clientId: {
            threadId: t.id,
            senderId: me.id,
            clientId: data.clientId,
          },
        },
      });
      if (existing) {
        if (
          existing.text !== (data.text || 'Vidéo partagée') ||
          existing.videoId !== (data.videoId || null)
        )
          throw new ConflictException(
            'Cet identifiant correspond à un autre message.',
          );
        return this.messageView(existing, actor);
      }
      if (
        current.status !== 'accepted' &&
        !(
          current.status === 'pending' &&
          current.requestFromId === me.id &&
          !(await tx.directMessage.count({ where: { threadId: t.id } }))
        )
      )
        throw new ForbiddenException(
          'Attendez l’acceptation de la demande avant de poursuivre.',
        );
      if (
        (await tx.directMessage.count({
          where: {
            senderId: me.id,
            createdAt: { gt: new Date(Date.now() - 60000) },
          },
        })) >= 20
      )
        throw new HttpException(
          'Patientez avant d’envoyer un nouveau message.',
          429,
        );
      const message = await tx.directMessage.create({
        data: {
          threadId: t.id,
          senderId: me.id,
          ...data,
          text: data.text || 'Vidéo partagée',
        },
      });
      await tx.directThread.update({
        where: { id: t.id },
        data: { updatedAt: new Date() },
      });
      return this.messageView(message, actor);
    });
  }
}
