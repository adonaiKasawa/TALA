import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { PushConfig } from './push-config.service.js';
import { NotificationsStore } from './notifications.store.js';
import { PushDevices } from './push-devices.service.js';
import { PushTransport } from './push-transport.service.js';
import { PushWorker } from './push-worker.service.js';
@Module({
  imports: [DatabaseModule],
  providers: [
    PushConfig,
    NotificationsStore,
    PushDevices,
    PushTransport,
    PushWorker,
  ],
  exports: [PushConfig, NotificationsStore, PushDevices],
})
export class NotificationsModule {}
