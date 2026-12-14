import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { ConfigModule } from '../config/config.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { VideoConfig } from './video-config.service.js';
import { PrivateStorage } from './private-storage.service.js';
import { MediaQueue } from './media-queue.service.js';
import { VideosService } from './videos.service.js';
import { MuxService } from './mux.service.js';
import { VideosController } from './videos.controller.js';
import { CaptionsService } from './captions.service.js';
import { TransitionPreview } from './transition-preview.service.js';
import { MediaProcess } from './media-process.service.js';
@Module({
  imports: [ConfigModule, DatabaseModule, BillingModule],
  providers: [
    TransitionPreview,
    VideoConfig,
    PrivateStorage,
    MediaQueue,
    VideosService,
    MuxService,
    CaptionsService,
    MediaProcess,
  ],
  controllers: [VideosController],
  exports: [
    VideoConfig,
    PrivateStorage,
    MediaQueue,
    VideosService,
    MuxService,
    MediaProcess,
  ],
})
export class VideosModule {}
