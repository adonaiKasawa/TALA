import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { z } from 'zod';
import { Database } from '../database/database.service.js';
import { PushConfig } from './push-config.service.js';
import { registerDevice } from './notification.schema.js';
@Injectable()
export class PushDevices {
  constructor(
    private readonly db: Database,
    private readonly config: PushConfig,
  ) {}
  async register(profileId: string, input: z.infer<typeof registerDevice>) {
    if (!(input.transport === 'web' ? this.config.web : this.config.fcm))
      throw new ServiceUnavailableException(
        'Les notifications push ne sont pas encore configurées pour cet appareil.',
      );
    const data =
      input.transport === 'web' ? input.subscription : { token: input.token };
    const tokenHash = createHash('sha256')
      .update(
        input.transport +
          ':' +
          (input.transport === 'web'
            ? input.subscription.endpoint
            : input.token),
      )
      .digest('hex');
    const device = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${
        'push-profile:' + profileId
      },0))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${
        'push-token:' + tokenHash
      },0))`;
      const previous = await tx.pushDevice.findUnique({ where: { tokenHash } });
      if (previous && previous.profileId !== profileId)
        throw new ConflictException(
          'Cet appareil doit être détaché de son ancien compte avant activation.',
        );
      if (
        !previous &&
        (await tx.pushDevice.count({ where: { profileId } })) >= 10
      )
        throw new ConflictException(
          'Désactivez un ancien appareil avant d’en ajouter un autre.',
        );
      const secret = this.config.encrypt(data);
      return tx.pushDevice.upsert({
        where: { tokenHash },
        create: {
          profileId,
          tokenHash,
          secret,
          transport: input.transport,
          platform: input.platform,
        },
        update: { secret, platform: input.platform },
      });
    });
    return {
      id: device.id,
      platform: device.platform,
      transport: device.transport,
    };
  }
  list(profileId: string) {
    return this.db.pushDevice.findMany({
      where: { profileId },
      select: { id: true, platform: true, transport: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    });
  }
  async remove(profileId: string, id?: string) {
    await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${
        'push-profile:' + profileId
      },0))`;
      await tx.pushDevice.deleteMany({
        where: { profileId, ...(id ? { id } : {}) },
      });
      // A remote token refresh may register a device again. Category preferences
      // remain authoritative, including after disabling all devices.
      if (!id)
        for (const kind of ['comments', 'mentions', 'follows', 'payments']) {
          await tx.notificationPreference.upsert({
            where: { profileId_kind: { profileId, kind } },
            create: { profileId, kind, push: false },
            update: { push: false },
          });
        }
    });
    return { deleted: true };
  }
}
