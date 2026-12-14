import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { VideosModule } from '../videos/videos.module.js';
import { FeedController } from './feed.controller.js';
import { FeedService } from './feed.service.js';
import { SocialService } from './social.service.js';
import { WatchService } from './watch.service.js';
import { CommunityService } from './community.service.js';
import { CommunityController } from './community.controller.js';
import { DiscoveryController } from './discovery.controller.js';
import { DiscoveryService } from './discovery.service.js';
import { SpaceController } from './space.controller.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { NotificationsController } from './notifications.controller.js';
import { CreatorController } from '../creator/creator.controller.js';
import { CreatorService } from '../creator/creator.service.js';
import { ExperienceController } from './experience.controller.js';
@Module({
  imports: [DatabaseModule, VideosModule, NotificationsModule, BillingModule],
  controllers: [
    ExperienceController,
    CreatorController,
    NotificationsController,
    CommunityController,
    DiscoveryController,
    FeedController,
    SpaceController,
  ],
  providers: [
    CreatorService,
    FeedService,
    SocialService,
    WatchService,
    CommunityService,
    DiscoveryService,
  ],
})
export class FeedModule {}
