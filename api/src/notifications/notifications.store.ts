import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Database } from '../database/database.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { profileVisibility } from '../feed/visibility.js';
import { cursorDecode, cursorEncode } from '../feed/feed.schema.js';
import {
  notificationKinds,
  notificationSettings,
} from './notification.schema.js';
import { PushConfig } from './push-config.service.js';
import type { z } from 'zod';

@Injectable()
export class NotificationsStore {
  constructor(
    readonly db: Database,
    readonly config: PushConfig,
  ) {}
  visibleWhere(recipientId: string): Prisma.NotificationWhereInput {
    return {
      recipientId,
      recipient: { suspended: false },
      AND: [
        {
          OR: [
            { actorId: null },
            {
              actor: {
                suspended: false,
                relationsFrom: { none: { toId: recipientId, kind: 'block' } },
                relationsTo: {
                  none: {
                    fromId: recipientId,
                    kind: { in: ['block', 'mute', 'restrict'] },
                  },
                },
              },
            },
          ],
        },
        {
          OR: [
            { videoId: null },
            {
              video: {
                status: 'published',
                profile: { suspended: false },
                OR: [
                  { profileId: recipientId },
                  {
                    visibility: { in: ['public', 'unlisted'] },
                    profile: {
                      AND: [
                        profileVisibility(recipientId),
                        {
                          relationsFrom: {
                            none: { toId: recipientId, kind: 'block' },
                          },
                          relationsTo: {
                            none: { fromId: recipientId, kind: 'block' },
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    };
  }
  async preferences(profileId: string) {
    const rows = await this.db.notificationPreference.findMany({
      where: { profileId },
    });
    return {
      items: notificationKinds.map((kind) => ({
        kind,
        inApp: rows.find((row) => row.kind === kind)?.inApp ?? true,
        push: rows.find((row) => row.kind === kind)?.push ?? true,
      })),
      push: this.config.capabilities(),
    };
  }
  async configure(
    profileId: string,
    input: z.infer<typeof notificationSettings>,
  ) {
    if (
      new Set(input.items.map((item) => item.kind)).size !== input.items.length
    )
      throw new BadRequestException('Catégorie répétée.');
    await this.db.$transaction(
      input.items.map((item) =>
        this.db.notificationPreference.upsert({
          where: { profileId_kind: { profileId, kind: item.kind } },
          create: { profileId, ...item },
          update: { inApp: item.inApp, push: item.push },
        }),
      ),
    );
    return this.preferences(profileId);
  }
  async create(
    tx: Prisma.TransactionClient,
    input: {
      recipientId: string;
      actorId?: string;
      kind: (typeof notificationKinds)[number];
      action?:
        | 'follow'
        | 'request'
        | 'accepted'
        | 'comment'
        | 'reply'
        | 'mention'
        | 'like'
        | 'payment';
      key: string;
      videoId?: string;
      commentId?: string;
    },
  ) {
    if (input.recipientId === input.actorId) return;
    const preference = await tx.notificationPreference.findUnique({
      where: {
        profileId_kind: { profileId: input.recipientId, kind: input.kind },
      },
    });
    if (preference && !preference.inApp && !preference.push) return;
    const id = randomUUID();
    const inserted = await tx.notification.createMany({
      data: [
        {
          id,
          recipientId: input.recipientId,
          actorId: input.actorId,
          kind: input.kind,
          action: input.action || 'created',
          dedupeKey: input.key,
          videoId: input.videoId,
          commentId: input.commentId,
          inApp: preference?.inApp ?? true,
        },
      ],
      skipDuplicates: true,
    });
    if (!inserted.count) return;
    if (
      !(await tx.notification.count({
        where: { id, ...this.visibleWhere(input.recipientId) },
      }))
    ) {
      await tx.notification.delete({ where: { id } });
      return;
    }
    if (preference?.push === false) return;
    const devices = await tx.pushDevice.findMany({
      where: {
        profileId: input.recipientId,
        transport: {
          in: [
            ...(this.config.web ? ['web'] : []),
            ...(this.config.fcm ? ['fcm'] : []),
          ],
        },
      },
      select: { id: true },
    });
    if (devices.length)
      await tx.pushDelivery.createMany({
        data: devices.map((device) => ({
          notificationId: id,
          deviceId: device.id,
        })),
        skipDuplicates: true,
      });
  }
  async list(
    profileId: string,
    cursor?: string,
    filters: {
      q?: string;
      kind?: (typeof notificationKinds)[number];
      unreadOnly?: boolean;
    } = {},
  ) {
    const filtered = !!(filters.q || filters.kind || filters.unreadOnly);
    const scope =
        'notifications:' +
        profileId +
        (filtered
          ? ':' +
            JSON.stringify([
              filters.q || '',
              filters.kind || '',
              !!filters.unreadOnly,
            ])
          : ''),
      after = cursorDecode(cursor, scope),
      base = { ...this.visibleWhere(profileId), inApp: true },
      where: Prisma.NotificationWhereInput = {
        AND: [
          base,
          ...(filters.kind ? [{ kind: filters.kind }] : []),
          ...(filters.unreadOnly ? [{ readAt: null }] : []),
          ...(filters.q
            ? [
                {
                  OR: [
                    {
                      actor: {
                        username: {
                          contains: filters.q,
                          mode: 'insensitive' as const,
                        },
                      },
                    },
                    {
                      actor: {
                        displayName: {
                          contains: filters.q,
                          mode: 'insensitive' as const,
                        },
                      },
                    },
                    {
                      video: {
                        title: {
                          contains: filters.q,
                          mode: 'insensitive' as const,
                        },
                      },
                    },
                    {
                      comment: {
                        text: {
                          contains: filters.q,
                          mode: 'insensitive' as const,
                        },
                      },
                    },
                  ],
                },
              ]
            : []),
        ],
      };
    const [rows, unread] = await Promise.all([
      this.db.notification.findMany({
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
        include: {
          actor: {
            select: { username: true, displayName: true, avatarUrl: true },
          },
          video: { select: { id: true, title: true, kind: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 31,
      }),
      this.db.notification.count({ where: { ...base, readAt: null } }),
    ]);
    const items = rows.slice(0, 30),
      last = items.at(-1);
    return {
      items: items.map(
        ({ id, kind, action, readAt, createdAt, actor, video, commentId }) => ({
          id,
          kind,
          action,
          readAt,
          createdAt,
          actor,
          video,
          commentId,
        }),
      ),
      unread,
      nextCursor:
        rows.length > 30 && last
          ? cursorEncode(last.id, last.createdAt, scope)
          : null,
    };
  }
  async one(profileId: string, id: string) {
    const row = await this.db.notification.findFirst({
      where: { id, ...this.visibleWhere(profileId) },
      select: {
        id: true,
        kind: true,
        video: { select: { id: true, kind: true } },
        actor: { select: { username: true } },
      },
    });
    if (!row) throw new NotFoundException('Notification indisponible.');
    return row;
  }
  async read(profileId: string, id?: string) {
    if (id) await this.one(profileId, id);
    await this.db.notification.updateMany({
      where: {
        ...this.visibleWhere(profileId),
        ...(id ? { id } : { inApp: true }),
        readAt: null,
      },
      data: { readAt: new Date() },
    });
    return { read: true };
  }
  async remove(profileId: string, id: string) {
    await this.db.notification.deleteMany({
      where: { id, recipientId: profileId },
    });
    return { deleted: true };
  }
  // Only future billing services call this inside their transaction; no client event endpoint.
  payment(tx: Prisma.TransactionClient, recipientId: string, eventId: string) {
    return this.create(tx, {
      recipientId,
      kind: 'payments',
      action: 'payment',
      key: 'payment:' + eventId + ':' + recipientId,
    });
  }
}
