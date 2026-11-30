import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Database } from '../database/database.service.js';
import { NotificationsStore } from './notifications.store.js';
import { PushConfig } from './push-config.service.js';
import { DeliveryError, PushTransport } from './push-transport.service.js';

@Injectable()
export class PushWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private cleanupTimer?: ReturnType<typeof setInterval>;
  private running?: Promise<void>;
  constructor(
    private readonly db: Database,
    private readonly store: NotificationsStore,
    private readonly config: PushConfig,
    private readonly transport: PushTransport,
  ) {}
  onModuleInit() {
    if (this.config.web || this.config.fcm) {
      this.timer = setInterval(() => {
        if (!this.running) {
          this.running = this.drainOnce()
            .catch(() => {})
            .finally(() => {
              this.running = undefined;
            });
        }
      }, 2000);
      this.timer.unref();
    }
    this.cleanupTimer = setInterval(() => {
      void this.cleanup().catch(() => {});
    }, 3600000);
    this.cleanupTimer.unref();
  }
  async onModuleDestroy() {
    clearInterval(this.timer);
    clearInterval(this.cleanupTimer);
    await this.running;
  }
  private async cleanup() {
    const before = new Date(Date.now() - 90 * 86400000);
    await this.db.notification.deleteMany({
      where: { createdAt: { lt: before } },
    });
    await this.db.playbackProgress.deleteMany({
      where: { updatedAt: { lt: before } },
    });
  }
  async drainOnce() {
    const available = () => ({
      state: 'pending',
      nextAttemptAt: { lte: new Date() },
      OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }],
    });
    const rows = await this.db.pushDelivery.findMany({
      where: available(),
      orderBy: { nextAttemptAt: 'asc' },
      take: 5,
      select: { id: true },
    });
    for (const { id } of rows) {
      const leaseId = randomUUID();
      const claimed = await this.db.pushDelivery.updateMany({
        where: { id, ...available() },
        data: {
          leaseId,
          leaseUntil: new Date(Date.now() + 60000),
          attempts: { increment: 1 },
        },
      });
      if (!claimed.count) continue;
      const job = await this.db.pushDelivery.findUnique({
        where: { id },
        include: { notification: true, device: true },
      });
      if (!job) continue;
      const complete = (
        state: string,
        lastErrorCode?: string,
        nextAttemptAt?: Date,
      ) =>
        this.db.pushDelivery.updateMany({
          where: { id, leaseId },
          data: {
            state,
            lastErrorCode,
            nextAttemptAt,
            leaseId: null,
            leaseUntil: null,
          },
        });
      try {
        const preference = await this.db.notificationPreference.findUnique({
          where: {
            profileId_kind: {
              profileId: job.notification.recipientId,
              kind: job.notification.kind,
            },
          },
        });
        const readable = await this.db.notification.count({
          where: {
            id: job.notificationId,
            ...this.store.visibleWhere(job.notification.recipientId),
          },
        });
        if (
          !readable ||
          preference?.push === false ||
          job.device.profileId !== job.notification.recipientId ||
          job.createdAt.getTime() < Date.now() - 86400000
        ) {
          await complete('cancelled');
          continue;
        }
        await this.transport.send(job.device, job.notificationId);
        await complete('sent');
      } catch (error) {
        const failure =
          error instanceof DeliveryError
            ? error
            : new DeliveryError('PUSH_RETRY');
        if (failure.invalidDevice)
          await this.db.pushDevice.deleteMany({
            where: { id: job.deviceId, updatedAt: job.device.updatedAt },
          });
        await complete(
          failure.permanent || job.attempts >= 8 ? 'failed' : 'pending',
          failure.code,
          new Date(Date.now() + Math.min(3600, 30 * 2 ** job.attempts) * 1000),
        );
      }
    }
  }
}
