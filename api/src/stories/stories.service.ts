import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import type { Principal } from '../auth/auth.metadata.js';
import { Database } from '../database/database.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { profileVisibility } from '../feed/visibility.js';

const day = 86_400_000;
const archiveDays = 30;
const summary = {
  id: true,
  caption: true,
  mime: true,
  createdAt: true,
  expiresAt: true,
} satisfies Prisma.StorySelect;
export const highlightInput = z.strictObject({
  title: z.string().trim().min(1).max(40),
  storyIds: z
    .array(z.uuid())
    .min(1)
    .max(20)
    .refine((ids) => ids.length === new Set(ids).size),
});
type HighlightInput = z.infer<typeof highlightInput>;

@Injectable()
export class StoriesService implements OnModuleInit, OnModuleDestroy {
  private cleanup?: ReturnType<typeof setInterval>;
  constructor(private readonly db: Database) {}

  onModuleInit() {
    this.cleanup = setInterval(
      () => void this.purge().catch(() => {}),
      60 * 60_000,
    );
    this.cleanup.unref();
    void this.purge().catch(() => {});
  }

  onModuleDestroy() {
    clearInterval(this.cleanup);
  }

  purge(now = new Date()) {
    return this.db.story.deleteMany({
      where: {
        expiresAt: { lte: new Date(+now - archiveDays * day) },
        highlights: { none: {} },
      },
    });
  }

  private async profile(actor?: Principal) {
    const profile =
      actor &&
      (await this.db.profile.findUnique({
        where: {
          issuer_subject: { issuer: actor.issuer, subject: actor.subject },
        },
        select: { id: true, suspended: true },
      }));
    if (profile?.suspended) throw new NotFoundException('Profil indisponible.');
    return profile || null;
  }

  async owner(actor: Principal) {
    const profile = await this.profile(actor);
    if (!profile)
      throw new UnauthorizedException(
        'Complétez votre profil pour publier une story.',
      );
    return profile.id;
  }

  private async viewerScope(actor?: Principal) {
    const viewer = await this.profile(actor);
    const exclusions = viewer
      ? await this.db.creatorRelation.findMany({
          where: {
            kind: 'block',
            OR: [{ fromId: viewer.id }, { toId: viewer.id }],
          },
          select: { fromId: true, toId: true },
        })
      : [];
    return {
      viewer,
      visible: profileVisibility(
        viewer?.id,
        exclusions.map((edge) =>
          edge.fromId === viewer?.id ? edge.toId : edge.fromId,
        ),
      ),
    };
  }

  private highlights(profileId: string, visible?: Prisma.ProfileWhereInput) {
    return this.db.storyHighlight
      .findMany({
        where: { profileId, profile: visible, items: { some: {} } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          title: true,
          items: {
            where: { story: { profileId } },
            orderBy: { position: 'asc' },
            select: { story: { select: summary } },
          },
        },
      })
      .then((rows) =>
        rows.map((row) => ({
          id: row.id,
          title: row.title,
          stories: row.items.map((item) => item.story),
        })),
      );
  }

  async home(actor?: Principal) {
    const { viewer, visible } = await this.viewerScope(actor);
    const active = { expiresAt: { gt: new Date() } };
    const profile: Prisma.ProfileWhereInput = viewer
      ? {
          AND: [
            visible,
            {
              OR: [
                { id: viewer.id },
                {
                  relationsTo: { some: { fromId: viewer.id, kind: 'follow' } },
                },
              ],
            },
          ],
        }
      : visible;
    const recent = await this.db.story.groupBy({
      by: ['profileId'],
      where: { ...active, profile },
      orderBy: [{ _max: { createdAt: 'desc' } }, { profileId: 'asc' }],
      take: 24,
    });
    const order = recent.map(({ profileId }) => profileId);
    if (viewer) {
      const own = order.indexOf(viewer.id);
      if (own >= 0) order.splice(own, 1);
      order.unshift(viewer.id);
    }
    if (!order.length) return { groups: [] };

    const creators = await this.db.profile.findMany({
      where: {
        AND: [profile, { id: { in: order }, stories: { some: active } }],
      },
      select: {
        id: true,
        displayName: true,
        avatarUrl: true,
        stories: {
          where: active,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: summary,
        },
      },
    });
    const byId = new Map(creators.map((creator) => [creator.id, creator]));
    const groups = order.flatMap((id) => {
      const creator = byId.get(id);
      return creator?.stories.length
        ? [{ ...creator, own: id === viewer?.id }]
        : [];
    });
    return { groups: groups.slice(0, 24) };
  }

  async list(username: string, actor?: Principal) {
    const { visible } = await this.viewerScope(actor);
    const creator = await this.db.profile.findFirst({
      where: { username, ...visible },
      select: { id: true },
    });
    if (!creator) throw new NotFoundException('Stories indisponibles.');
    const [active, highlights] = await Promise.all([
      this.db.story.findMany({
        where: {
          profileId: creator.id,
          profile: visible,
          expiresAt: { gt: new Date() },
        },
        select: summary,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.highlights(creator.id, visible),
    ]);
    return { active, highlights };
  }

  async archive(actor: Principal) {
    const profileId = await this.owner(actor);
    const now = new Date();
    const [stories, highlights] = await Promise.all([
      this.db.story.findMany({
        where: {
          profileId,
          OR: [
            { expiresAt: { gt: new Date(+now - archiveDays * day) } },
            { highlights: { some: {} } },
          ],
        },
        select: summary,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.highlights(profileId),
    ]);
    return {
      active: stories.filter((story) => story.expiresAt > now).reverse(),
      archive: stories,
      highlights,
    };
  }

  private async lock(tx: Prisma.TransactionClient, id: string) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'stories:' + id}, 0))`;
    if (!(await tx.profile.count({ where: { id, suspended: false } })))
      throw new NotFoundException('Profil indisponible.');
  }

  async publish(
    profileId: string,
    caption: string,
    input: { mime: string; media: Buffer },
  ) {
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, profileId);
      const now = new Date();
      await tx.story.deleteMany({
        where: {
          profileId,
          expiresAt: { lte: new Date(+now - archiveDays * day) },
          highlights: { none: {} },
        },
      });
      const key = createHash('sha256')
        .update('story-publish:' + profileId)
        .digest('hex');
      const stored = await tx.story.count({ where: { profileId } });
      const quota = await tx.rateBucket.findUnique({ where: { key } });
      const open = !!quota && quota.expiresAt > now;
      if ((open && quota.count >= 10) || stored >= 60)
        throw new ConflictException(
          'Limite atteinte. Vous pouvez conserver 60 stories et en publier 10 par période de 24 heures.',
        );
      const counter = {
        count: open ? quota.count + 1 : 1,
        expiresAt: open ? quota.expiresAt : new Date(+now + day),
      };
      await tx.rateBucket.upsert({
        where: { key },
        create: { key, ...counter },
        update: counter,
      });
      return tx.story.create({
        data: {
          profileId,
          caption,
          mime: input.mime,
          media: new Uint8Array(input.media),
          size: input.media.length,
          createdAt: now,
          expiresAt: new Date(+now + day),
        },
        select: summary,
      });
    });
  }

  async remove(id: string, actor: Principal) {
    const profileId = await this.owner(actor);
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, profileId);
      const deleted = await tx.story.deleteMany({ where: { id, profileId } });
      if (!deleted.count) throw new NotFoundException('Story indisponible.');
      await tx.storyHighlight.deleteMany({
        where: { profileId, items: { none: {} } },
      });
      return { removed: true };
    });
  }

  async saveHighlight(
    id: string | undefined,
    input: HighlightInput,
    actor: Principal,
  ) {
    const profileId = await this.owner(actor);
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, profileId);
      const valid = await tx.story.count({
        where: {
          profileId,
          id: { in: input.storyIds },
          OR: [
            { expiresAt: { gt: new Date(Date.now() - archiveDays * day) } },
            { highlights: { some: {} } },
          ],
        },
      });
      if (valid !== input.storyIds.length)
        throw new BadRequestException(
          'Une story sélectionnée n’est plus disponible.',
        );
      const items = input.storyIds.map((storyId, position) => ({
        storyId,
        position,
      }));
      if (id) {
        const updated = await tx.storyHighlight.updateMany({
          where: { id, profileId },
          data: { title: input.title },
        });
        if (!updated.count) throw new NotFoundException('Album indisponible.');
        await tx.storyHighlightItem.deleteMany({ where: { highlightId: id } });
        await tx.storyHighlightItem.createMany({
          data: items.map((item) => ({ ...item, highlightId: id })),
        });
        return { id };
      }
      if ((await tx.storyHighlight.count({ where: { profileId } })) >= 10)
        throw new ConflictException(
          'Votre profil peut afficher jusqu’à dix albums à la une.',
        );
      return tx.storyHighlight.create({
        data: {
          profileId,
          title: input.title,
          items: { createMany: { data: items } },
        },
        select: { id: true },
      });
    });
  }

  async removeHighlight(id: string, actor: Principal) {
    const profileId = await this.owner(actor);
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, profileId);
      const deleted = await tx.storyHighlight.deleteMany({
        where: { id, profileId },
      });
      if (!deleted.count) throw new NotFoundException('Album indisponible.');
      return { removed: true };
    });
  }

  async media(id: string, actor?: Principal) {
    const { viewer, visible } = await this.viewerScope(actor);
    const now = new Date();
    const story = await this.db.story.findFirst({
      where: {
        id,
        profile: visible,
        OR: [
          { expiresAt: { gt: now } },
          { highlights: { some: {} } },
          ...(viewer
            ? [
                {
                  profileId: viewer.id,
                  expiresAt: { gt: new Date(+now - archiveDays * day) },
                },
              ]
            : []),
        ],
      },
      select: { mime: true, size: true, media: true },
    });
    if (!story) throw new NotFoundException('Story indisponible.');
    return story;
  }
}
